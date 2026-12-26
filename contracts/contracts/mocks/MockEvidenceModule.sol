// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IEvidenceModule} from "../interfaces/IKlerosV2.sol";

/// @notice Local EvidenceModule mock. Matches live Arbitrum Sepolia submitEvidence.
/// @dev Records the last submission so tests can assert the escrow forwarded the URI.
contract MockEvidenceModule is IEvidenceModule {
    uint256 public submissionCount;
    uint256 public lastExternalDisputeID;
    address public lastParty;
    string public lastEvidence;

    mapping(uint256 => uint256) public submissionsFor;

    function submitEvidence(uint256 _externalDisputeID, string calldata _evidence) external {
        submissionCount += 1;
        lastExternalDisputeID = _externalDisputeID;
        lastParty = msg.sender;
        lastEvidence = _evidence;
        submissionsFor[_externalDisputeID] += 1;
        emit Evidence(_externalDisputeID, msg.sender, _evidence);
    }
}
