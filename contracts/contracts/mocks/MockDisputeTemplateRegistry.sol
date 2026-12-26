// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IDisputeTemplateRegistry} from "../interfaces/IKlerosV2.sol";

/// @notice Local DisputeTemplateRegistry mock. Matches live setDisputeTemplate.
/// @dev First registered template ID is 0, same as Kleros V2 (`templateId = templates++`).
contract MockDisputeTemplateRegistry is IDisputeTemplateRegistry {
    uint256 public templates;

    mapping(uint256 => string) public templateTagOf;
    mapping(uint256 => string) public templateDataOf;
    mapping(uint256 => string) public templateDataMappingsOf;

    function setDisputeTemplate(
        string memory _templateTag,
        string memory _templateData,
        string memory _templateDataMappings
    ) external returns (uint256 templateId) {
        templateId = templates++;
        templateTagOf[templateId] = _templateTag;
        templateDataOf[templateId] = _templateData;
        templateDataMappingsOf[templateId] = _templateDataMappings;
        emit DisputeTemplate(templateId, _templateTag, _templateData, _templateDataMappings);
    }
}
