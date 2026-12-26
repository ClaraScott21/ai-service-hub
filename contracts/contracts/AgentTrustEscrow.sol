// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {
    IArbitrableV2,
    IArbitratorV2,
    IDisputeTemplateRegistry,
    IEvidenceModule
} from "./interfaces/IKlerosV2.sol";

/**
 * @title AgentTrustEscrow
 * @notice USDC escrow for AI-agent tasks. Kleros V2 rules on disputes.
 * @dev Payment token is Arbitrum Sepolia USDC (6 decimals). Arbitration cost is
 *      always read live from KlerosCore. Never hardcode the fee.
 *
 *      Pattern inspiration: kleros-x402 (MIT). This contract is original work
 *      for AgentTrust; it is not a copy of AuthCaptureEscrow.
 *
 *      Rulings:
 *        1 = AgentWins  -> release USDC to agent
 *        2 = ClientWins -> refund USDC to client
 *        0 = RefuseToArbitrate -> refund USDC to client
 */
contract AgentTrustEscrow is IArbitrableV2, ReentrancyGuard {
    using SafeERC20 for IERC20;

    enum TaskStatus {
        None,
        Funded,
        Submitted,
        Disputed,
        Released,
        Refunded
    }

    struct Task {
        uint256 id;
        address client;
        address agent;
        uint256 amount;
        bytes32 acceptanceCriteriaHash;
        string metadataUri;
        string deliverableUri;
        string evidenceUri;
        TaskStatus status;
        uint256 disputeId;
        uint256 ruling;
        address disputedBy;
        uint256 reviewWindow;
        uint256 reviewDeadline;
        uint256 deliveryDeadline;
    }

    uint256 public constant RULING_REFUSE = 0;
    uint256 public constant RULING_AGENT_WINS = 1;
    uint256 public constant RULING_CLIENT_WINS = 2;
    uint256 public constant NUMBER_OF_RULING_OPTIONS = 2;
    uint256 public constant COURT_ID = 8;
    uint256 public constant MIN_JURORS = 3;
    uint256 public constant DISPUTE_KIT_ID = 1;
    uint256 public constant DEFAULT_REVIEW_WINDOW = 3 days;
    uint256 public constant MIN_REVIEW_WINDOW = 60;
    uint256 public constant DEFAULT_DELIVERY_WINDOW = 1 days;

    IERC20 public immutable usdc;
    IArbitratorV2 public immutable klerosCore;
    IEvidenceModule public immutable evidenceModule;
    IDisputeTemplateRegistry public immutable disputeTemplateRegistry;
    uint256 public immutable templateId;
    bytes public arbitratorExtraData;

    /// @dev Official Kleros V2 single-select template registered at construction.
    string public constant DISPUTE_TEMPLATE_TAG = "AgentTrust";
    string public constant DISPUTE_TEMPLATE_MAPPINGS = "[]";
    string public constant DISPUTE_TEMPLATE =
        '{"version":"1.0","title":"AgentTrust AI Service Escrow Dispute","description":"The client locked USDC in the AgentTrust escrow for an AI agent task with hashed acceptance criteria. Jurors should review the submitted evidence: the acceptance criteria, the deliverable, the Testing Agent report, and any agent counter-evidence.","question":"Did the AI agent satisfy the locked acceptance criteria for this AgentTrust task?","type":"single-select","answers":[{"id":"0x1","title":"Pay Agent","description":"Release the escrowed USDC to the AI agent."},{"id":"0x2","title":"Refund Client","description":"Refund the escrowed USDC to the client."}],"arbitratorChainID":"421614","arbitratorAddress":"0xE8442307d36e9bf6aB27F1A009F95CE8E11C3479","category":"Escrow","lang":"en_US"}';

    uint256 public nextTaskId;
    mapping(uint256 => Task) private tasks;
    mapping(uint256 => uint256) public disputeToTask;
    mapping(uint256 => bool) public disputeRuled;

    event TaskCreated(
        uint256 indexed taskId,
        address indexed client,
        address indexed agent,
        uint256 amount,
        bytes32 acceptanceCriteriaHash,
        string metadataUri
    );
    event WorkSubmitted(uint256 indexed taskId, address indexed agent, string deliverableUri);
    event ReviewWindowStarted(uint256 indexed taskId, uint256 reviewDeadline);
    event WorkApproved(uint256 indexed taskId, address indexed client);
    event PaymentReleased(uint256 indexed taskId, address indexed agent, uint256 amount);
    event PaymentRefunded(uint256 indexed taskId, address indexed client, uint256 amount);
    event TaskFailedRefunded(uint256 indexed taskId, address indexed client, uint256 amount);
    event UndeliveredRefunded(uint256 indexed taskId, address indexed client, uint256 amount);
    event TimeoutClaimed(uint256 indexed taskId, address indexed agent, uint256 amount);
    event DisputeRaised(
        uint256 indexed taskId,
        uint256 indexed disputeId,
        address indexed raisedBy,
        string evidenceUri,
        uint256 arbitrationCost
    );
    event DisputeResolved(uint256 indexed taskId, uint256 indexed disputeId, uint256 ruling);
    event Evidence(uint256 indexed _externalDisputeID, address indexed _party, string _evidence);
    event CounterEvidenceSubmitted(
        uint256 indexed taskId,
        uint256 indexed disputeId,
        address indexed party,
        string evidenceUri
    );

    error ZeroAddress();
    error ZeroAmount();
    error InvalidAgent();
    error TaskNotFound(uint256 taskId);
    error InvalidStatus(TaskStatus expected, TaskStatus actual);
    error NotClient();
    error NotAgent();
    error NotParty();
    error NotArbitrator();
    error InsufficientArbitrationFee(uint256 sent, uint256 required);
    error ArbitrationFeeRefundFailed();
    error DisputeAlreadyRuled(uint256 disputeId);
    error UnknownDispute(uint256 disputeId);
    error EmptyUri();
    error ReviewWindowTooShort(uint256 provided, uint256 minimum);
    error ReviewWindowNotElapsed(uint256 currentTime, uint256 deadline);
    error DeliveryWindowNotElapsed(uint256 currentTime, uint256 deadline);

    constructor(
        address _usdc,
        address _klerosCore,
        address _evidenceModule,
        address _disputeTemplateRegistry
    ) {
        if (
            _usdc == address(0) ||
            _klerosCore == address(0) ||
            _evidenceModule == address(0) ||
            _disputeTemplateRegistry == address(0)
        ) {
            revert ZeroAddress();
        }
        usdc = IERC20(_usdc);
        klerosCore = IArbitratorV2(_klerosCore);
        evidenceModule = IEvidenceModule(_evidenceModule);
        disputeTemplateRegistry = IDisputeTemplateRegistry(_disputeTemplateRegistry);
        arbitratorExtraData = abi.encode(COURT_ID, MIN_JURORS, DISPUTE_KIT_ID);
        nextTaskId = 1;

        templateId = disputeTemplateRegistry.setDisputeTemplate(
            DISPUTE_TEMPLATE_TAG,
            DISPUTE_TEMPLATE,
            DISPUTE_TEMPLATE_MAPPINGS
        );
    }

    /// @notice Client locks USDC and assigns an agent. Caller must have approved this contract.
    /// @dev Uses DEFAULT_REVIEW_WINDOW (3 days) so existing callers stay compatible.
    function createTask(
        address agent,
        uint256 amount,
        bytes32 acceptanceCriteriaHash,
        string calldata metadataUri
    ) external nonReentrant returns (uint256 taskId) {
        return _createTask(agent, amount, acceptanceCriteriaHash, metadataUri, DEFAULT_REVIEW_WINDOW);
    }

    /// @notice Same as createTask, with a custom review window for live demos.
    /// @param reviewWindowSeconds Must be at least MIN_REVIEW_WINDOW (60 seconds).
    function createTaskWithWindow(
        address agent,
        uint256 amount,
        bytes32 acceptanceCriteriaHash,
        string calldata metadataUri,
        uint256 reviewWindowSeconds
    ) external nonReentrant returns (uint256 taskId) {
        if (reviewWindowSeconds < MIN_REVIEW_WINDOW) {
            revert ReviewWindowTooShort(reviewWindowSeconds, MIN_REVIEW_WINDOW);
        }
        return _createTask(agent, amount, acceptanceCriteriaHash, metadataUri, reviewWindowSeconds);
    }

    /// @notice Assigned agent submits a deliverable URI while the task is Funded.
    function submitWork(uint256 taskId, string calldata deliverableUri) external {
        Task storage task = _requireTask(taskId);
        if (msg.sender != task.agent) revert NotAgent();
        if (task.status != TaskStatus.Funded) {
            revert InvalidStatus(TaskStatus.Funded, task.status);
        }
        if (bytes(deliverableUri).length == 0) revert EmptyUri();

        task.deliverableUri = deliverableUri;
        task.status = TaskStatus.Submitted;
        task.reviewDeadline = block.timestamp + task.reviewWindow;

        emit WorkSubmitted(taskId, msg.sender, deliverableUri);
        emit ReviewWindowStarted(taskId, task.reviewDeadline);
    }

    /// @notice Client approves submitted work and releases USDC to the agent.
    function approveWork(uint256 taskId) external nonReentrant {
        Task storage task = _requireTask(taskId);
        if (msg.sender != task.client) revert NotClient();
        if (task.status != TaskStatus.Submitted) {
            revert InvalidStatus(TaskStatus.Submitted, task.status);
        }

        task.status = TaskStatus.Released;
        usdc.safeTransfer(task.agent, task.amount);

        emit WorkApproved(taskId, msg.sender);
        emit PaymentReleased(taskId, task.agent, task.amount);
    }

    /// @notice Agent refunds the client when the funded task failed before delivery.
    /// @dev Only the assigned agent may call this, and only while the task is Funded.
    function refundFailedTask(uint256 taskId) external nonReentrant {
        Task storage task = _requireTask(taskId);
        if (msg.sender != task.agent) revert NotAgent();
        if (task.status != TaskStatus.Funded) {
            revert InvalidStatus(TaskStatus.Funded, task.status);
        }

        task.status = TaskStatus.Refunded;
        usdc.safeTransfer(task.client, task.amount);

        emit PaymentRefunded(taskId, task.client, task.amount);
        emit TaskFailedRefunded(taskId, task.client, task.amount);
    }

    /// @notice Client refunds escrowed USDC if the agent did not deliver by `deliveryDeadline`.
    /// @dev Only the client may call this, only while Funded, and only after the delivery window.
    function refundIfUndelivered(uint256 taskId) external nonReentrant {
        Task storage task = _requireTask(taskId);
        if (msg.sender != task.client) revert NotClient();
        if (task.status != TaskStatus.Funded) {
            revert InvalidStatus(TaskStatus.Funded, task.status);
        }
        if (block.timestamp < task.deliveryDeadline) {
            revert DeliveryWindowNotElapsed(block.timestamp, task.deliveryDeadline);
        }

        task.status = TaskStatus.Refunded;
        usdc.safeTransfer(task.client, task.amount);

        emit PaymentRefunded(taskId, task.client, task.amount);
        emit UndeliveredRefunded(taskId, task.client, task.amount);
    }

    /// @notice Agent claims escrowed USDC after the client review window elapses.
    /// @dev Only while Submitted. A dispute locks funds until Kleros rules.
    function claimAfterTimeout(uint256 taskId) external nonReentrant {
        Task storage task = _requireTask(taskId);
        if (msg.sender != task.agent) revert NotAgent();
        if (task.status != TaskStatus.Submitted) {
            revert InvalidStatus(TaskStatus.Submitted, task.status);
        }
        if (block.timestamp < task.reviewDeadline) {
            revert ReviewWindowNotElapsed(block.timestamp, task.reviewDeadline);
        }

        task.status = TaskStatus.Released;
        usdc.safeTransfer(task.agent, task.amount);

        emit PaymentReleased(taskId, task.agent, task.amount);
        emit TimeoutClaimed(taskId, task.agent, task.amount);
    }

    /// @notice Client or agent opens a Kleros V2 dispute while the task is Submitted.
    /// @dev Reads live arbitrationCost from KlerosCore. Refunds unused ETH.
    function raiseDispute(
        uint256 taskId,
        string calldata evidenceUri
    ) external payable nonReentrant returns (uint256 disputeId) {
        Task storage task = _requireTask(taskId);
        if (msg.sender != task.client && msg.sender != task.agent) revert NotParty();
        if (task.status != TaskStatus.Submitted) {
            revert InvalidStatus(TaskStatus.Submitted, task.status);
        }
        if (bytes(evidenceUri).length == 0) revert EmptyUri();

        uint256 cost = klerosCore.arbitrationCost(arbitratorExtraData);
        if (msg.value < cost) revert InsufficientArbitrationFee(msg.value, cost);

        task.status = TaskStatus.Disputed;
        task.evidenceUri = evidenceUri;
        task.disputedBy = msg.sender;

        disputeId = klerosCore.createDispute{value: cost}(
            NUMBER_OF_RULING_OPTIONS,
            arbitratorExtraData
        );
        task.disputeId = disputeId;
        disputeToTask[disputeId] = taskId;

        // Live Arbitrum Sepolia EvidenceModule keys evidence by _externalDisputeID.
        // DisputeRequest uses taskId as that ID, so Court indexes this group.
        evidenceModule.submitEvidence(taskId, evidenceUri);

        emit DisputeRaised(taskId, disputeId, msg.sender, evidenceUri, cost);
        emit DisputeRequest(klerosCore, disputeId, taskId, templateId, "");
        emit Evidence(taskId, msg.sender, evidenceUri);

        if (msg.value > cost) {
            (bool success, ) = msg.sender.call{value: msg.value - cost}("");
            if (!success) revert ArbitrationFeeRefundFailed();
        }
    }

    /// @notice KlerosCore delivers the ruling. Executes payment immediately.
    /// @dev Only the configured KlerosCore may call this. Double execution is rejected.
    function rule(uint256 _disputeID, uint256 _ruling) external override nonReentrant {
        if (msg.sender != address(klerosCore)) revert NotArbitrator();
        if (disputeRuled[_disputeID]) revert DisputeAlreadyRuled(_disputeID);

        uint256 taskId = disputeToTask[_disputeID];
        if (taskId == 0) revert UnknownDispute(_disputeID);

        Task storage task = tasks[taskId];
        if (task.status != TaskStatus.Disputed) {
            revert InvalidStatus(TaskStatus.Disputed, task.status);
        }

        disputeRuled[_disputeID] = true;
        task.ruling = _ruling;

        emit Ruling(klerosCore, _disputeID, _ruling);

        if (_ruling == RULING_AGENT_WINS) {
            task.status = TaskStatus.Released;
            usdc.safeTransfer(task.agent, task.amount);
            emit PaymentReleased(taskId, task.agent, task.amount);
        } else {
            // Ruling 2 (ClientWins), ruling 0 (RefuseToArbitrate), and any
            // unexpected value refund the client. Contested funds never stay stuck
            // after a ruling is delivered.
            task.status = TaskStatus.Refunded;
            usdc.safeTransfer(task.client, task.amount);
            emit PaymentRefunded(taskId, task.client, task.amount);
        }

        emit DisputeResolved(taskId, _disputeID, _ruling);
    }

    /// @notice Client or agent posts additional evidence while a dispute is open.
    /// @dev Emits Kleros-style Evidence so jurors and indexers can pick up the URI.
    function submitEvidence(uint256 taskId, string calldata evidenceUri) external {
        Task storage task = _requireTask(taskId);
        if (msg.sender != task.client && msg.sender != task.agent) revert NotParty();
        if (task.status != TaskStatus.Disputed) {
            revert InvalidStatus(TaskStatus.Disputed, task.status);
        }
        if (bytes(evidenceUri).length == 0) revert EmptyUri();

        evidenceModule.submitEvidence(taskId, evidenceUri);

        emit Evidence(taskId, msg.sender, evidenceUri);
        emit CounterEvidenceSubmitted(taskId, task.disputeId, msg.sender, evidenceUri);
    }

    /// @notice Live arbitration fee in wei, read from KlerosCore.
    function getArbitrationCost() external view returns (uint256) {
        return klerosCore.arbitrationCost(arbitratorExtraData);
    }

    function getTask(uint256 taskId) external view returns (Task memory) {
        Task memory task = tasks[taskId];
        if (task.status == TaskStatus.None) revert TaskNotFound(taskId);
        return task;
    }

    function getTaskStatus(uint256 taskId) external view returns (TaskStatus) {
        return tasks[taskId].status;
    }

    function _requireTask(uint256 taskId) internal view returns (Task storage task) {
        task = tasks[taskId];
        if (task.status == TaskStatus.None) revert TaskNotFound(taskId);
    }

    function _createTask(
        address agent,
        uint256 amount,
        bytes32 acceptanceCriteriaHash,
        string calldata metadataUri,
        uint256 reviewWindow
    ) internal returns (uint256 taskId) {
        if (agent == address(0)) revert ZeroAddress();
        if (agent == msg.sender) revert InvalidAgent();
        if (amount == 0) revert ZeroAmount();
        if (bytes(metadataUri).length == 0) revert EmptyUri();

        taskId = nextTaskId;
        nextTaskId += 1;

        Task storage task = tasks[taskId];
        task.id = taskId;
        task.client = msg.sender;
        task.agent = agent;
        task.amount = amount;
        task.acceptanceCriteriaHash = acceptanceCriteriaHash;
        task.metadataUri = metadataUri;
        task.status = TaskStatus.Funded;
        task.reviewWindow = reviewWindow;
        task.deliveryDeadline = block.timestamp + DEFAULT_DELIVERY_WINDOW;

        usdc.safeTransferFrom(msg.sender, address(this), amount);

        emit TaskCreated(taskId, msg.sender, agent, amount, acceptanceCriteriaHash, metadataUri);
    }
}
