// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/**
 * @title IKlerosV2
 * @notice Kleros V2 interfaces matching the Arbitrum Sepolia deployment.
 * @dev Sources:
 *      - https://github.com/kleros/kleros-v2 (IArbitratorV2, IArbitrableV2, IEvidence)
 *      - Pattern inspiration: https://github.com/kleros/kleros-x402 (MIT)
 *
 * Extra data for KlerosCore is ABI-encoded:
 *   (uint256 courtId, uint256 minJurors, uint256 disputeKitId)
 * AgentTrust uses Court 8 (Agentic Commerce Court), 3 jurors, classic kit 1.
 */

interface IArbitrableV2 {
    event DisputeRequest(
        IArbitratorV2 indexed _arbitrator,
        uint256 indexed _arbitratorDisputeID,
        uint256 _externalDisputeID,
        uint256 _templateId,
        string _templateUri
    );

    event Ruling(
        IArbitratorV2 indexed _arbitrator,
        uint256 indexed _disputeID,
        uint256 _ruling
    );

    /// @notice Give a ruling for a dispute. Must be called by the arbitrator.
    /// @dev Ruling 0 is reserved for "refuse to arbitrate / unable to rule".
    function rule(uint256 _disputeID, uint256 _ruling) external;
}

interface IArbitratorV2 {
    event DisputeCreation(uint256 indexed _disputeID, IArbitrableV2 indexed _arbitrable);

    event Ruling(
        IArbitrableV2 indexed _arbitrable,
        uint256 indexed _disputeID,
        uint256 _ruling
    );

    function createDispute(
        uint256 _numberOfChoices,
        bytes calldata _extraData
    ) external payable returns (uint256 disputeID);

    function createDispute(
        uint256 _numberOfChoices,
        bytes calldata _extraData,
        IERC20 _feeToken,
        uint256 _feeAmount
    ) external returns (uint256 disputeID);

    function arbitrationCost(bytes calldata _extraData) external view returns (uint256 cost);

    function arbitrationCost(
        bytes calldata _extraData,
        IERC20 _feeToken
    ) external view returns (uint256 cost);

    function currentRuling(
        uint256 _disputeID
    ) external view returns (uint256 ruling, bool tied, bool overridden);
}

/// @notice Minimal EvidenceModule surface used by AgentTrust.
/// @dev Evidence group ID is the external dispute ID, not necessarily the Court case ID.
interface IEvidenceModule {
    event Evidence(
        uint256 indexed _externalDisputeID,
        address indexed _party,
        string _evidence
    );

    function submitEvidence(uint256 _externalDisputeID, string calldata _evidence) external;
}
