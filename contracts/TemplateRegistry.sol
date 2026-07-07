// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title TemplateRegistry
/// @notice Stores certificate templates: a numeric ID plus the ordered list
///         of field names that a certificate issued against that template
///         must supply (e.g. ["studentName", "courseName", "grade", "issueDate"]).
contract TemplateRegistry {
    struct Template {
        uint256 templateId;
        string[] templateFields;
        bool isActive;
        address createdBy;
        uint256 createdAt;
    }

    address public owner;
    uint256 public templateCount;

    mapping(uint256 => Template) private templates;

    event TemplateCreated(uint256 indexed templateId, string[] templateFields);
    event TemplateStatusUpdated(uint256 indexed templateId, bool isActive);

    modifier onlyOwner() {
        require(msg.sender == owner, "TemplateRegistry: not owner");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    function createTemplate(string[] calldata templateFields)
        external
        onlyOwner
        returns (uint256 templateId)
    {
        require(templateFields.length > 0, "TemplateRegistry: no fields");

        templateCount += 1;
        templateId = templateCount;

        templates[templateId] = Template({
            templateId: templateId,
            templateFields: templateFields,
            isActive: true,
            createdBy: msg.sender,
            createdAt: block.timestamp
        });

        emit TemplateCreated(templateId, templateFields);
    }

    function setTemplateStatus(uint256 templateId, bool isActive) external onlyOwner {
        require(templates[templateId].createdAt != 0, "TemplateRegistry: not found");
        templates[templateId].isActive = isActive;
        emit TemplateStatusUpdated(templateId, isActive);
    }

    function getTemplate(uint256 templateId) external view returns (Template memory) {
        return templates[templateId];
    }

    function getTemplateFields(uint256 templateId) external view returns (string[] memory) {
        return templates[templateId].templateFields;
    }
}
