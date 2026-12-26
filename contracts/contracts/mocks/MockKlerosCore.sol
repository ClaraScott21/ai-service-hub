// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IArbitrableV2, IArbitratorV2} from "../interfaces/IKlerosV2.sol";

/// @notice Deterministic KlerosCore mock for local Hardhat tests.
/// @dev arbitrationCost is configurable so tests can prove the escrow reads it live.
contract MockKlerosCore {
    uint256 public arbitrationFee;
    uint256 public disputeCount;

    mapping(uint256 => address) public arbitrableOf;
    mapping(uint256 => uint256) public choicesOf;
    mapping(uint256 => bool) public ruled;

    event DisputeCreated(uint256 indexed disputeID, address indexed arbitrable, uint256 choices);
    event RulingGiven(uint256 indexed disputeID, uint256 ruling);

    constructor(uint256 _arbitrationFee) {
        arbitrationFee = _arbitrationFee;
    }

    function setArbitrationFee(uint256 _arbitrationFee) external {
        arbitrationFee = _arbitrationFee;
    }

    function arbitrationCost(bytes calldata) external view returns (uint256) {
        return arbitrationFee;
    }

    function createDispute(
        uint256 _numberOfChoices,
        bytes calldata
    ) external payable returns (uint256 disputeID) {
        require(msg.value >= arbitrationFee, "MockKlerosCore: fee too low");
        disputeID = disputeCount;
        disputeCount += 1;
        arbitrableOf[disputeID] = msg.sender;
        choicesOf[disputeID] = _numberOfChoices;
        emit DisputeCreated(disputeID, msg.sender, _numberOfChoices);
        emit IArbitratorV2.DisputeCreation(disputeID, IArbitrableV2(msg.sender));
    }

    function giveRuling(uint256 _disputeID, uint256 _ruling) external {
        require(arbitrableOf[_disputeID] != address(0), "MockKlerosCore: unknown dispute");
        require(!ruled[_disputeID], "MockKlerosCore: already ruled");
        ruled[_disputeID] = true;
        IArbitrableV2(arbitrableOf[_disputeID]).rule(_disputeID, _ruling);
        emit RulingGiven(_disputeID, _ruling);
        emit IArbitratorV2.Ruling(IArbitrableV2(arbitrableOf[_disputeID]), _disputeID, _ruling);
    }

    /// @dev Test helper: call rule() again so the escrow double-execution guard can be asserted.
    function replayRule(uint256 _disputeID, uint256 _ruling) external {
        require(arbitrableOf[_disputeID] != address(0), "MockKlerosCore: unknown dispute");
        IArbitrableV2(arbitrableOf[_disputeID]).rule(_disputeID, _ruling);
    }
}
