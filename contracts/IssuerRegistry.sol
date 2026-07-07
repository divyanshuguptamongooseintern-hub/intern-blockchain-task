// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title IssuerRegistry
/// @notice Holds all approved issuers, their corporate identity details,
///         and the on-chain address (public key) used to verify their
///         certificate signatures.
contract IssuerRegistry {
    enum RegistrationType { PrivateLimited, PublicLimited, LLP, LLC }

    struct Issuer {
        uint256 issuerId;
        string issuerName;
        string registrationNumber;
        RegistrationType registrationType;
        uint256 dateOfEstablishment;  // unix timestamp
        address issuerAddress;        // address derived from issuer's key pair (public key)
        bool isActive;
        uint256 registeredAt;
    }

    address public owner;
    uint256 public issuerCount;

    mapping(uint256 => Issuer) private issuers;
    mapping(address => uint256) private addressToIssuerId; // reverse lookup, 0 = not found

    event IssuerRegistered(uint256 indexed issuerId, address indexed issuerAddress, string issuerName);
    event IssuerStatusUpdated(uint256 indexed issuerId, bool isActive);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    modifier onlyOwner() {
        require(msg.sender == owner, "IssuerRegistry: not owner");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "IssuerRegistry: zero address");
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }

    function registerIssuer(
        string calldata issuerName,
        string calldata registrationNumber,
        RegistrationType registrationType,
        uint256 dateOfEstablishment,
        address issuerAddress
    ) external onlyOwner returns (uint256 issuerId) {
        require(issuerAddress != address(0), "IssuerRegistry: zero address");
        require(addressToIssuerId[issuerAddress] == 0, "IssuerRegistry: address already registered");

        issuerCount += 1;
        issuerId = issuerCount;

        issuers[issuerId] = Issuer({
            issuerId: issuerId,
            issuerName: issuerName,
            registrationNumber: registrationNumber,
            registrationType: registrationType,
            dateOfEstablishment: dateOfEstablishment,
            issuerAddress: issuerAddress,
            isActive: true,
            registeredAt: block.timestamp
        });

        addressToIssuerId[issuerAddress] = issuerId;

        emit IssuerRegistered(issuerId, issuerAddress, issuerName);
    }

    function setIssuerStatus(uint256 issuerId, bool isActive) external onlyOwner {
        require(issuers[issuerId].registeredAt != 0, "IssuerRegistry: not registered");
        issuers[issuerId].isActive = isActive;
        emit IssuerStatusUpdated(issuerId, isActive);
    }

    function getIssuer(uint256 issuerId) external view returns (Issuer memory) {
        return issuers[issuerId];
    }

    function getIssuerByAddress(address issuerAddress) external view returns (Issuer memory) {
        uint256 issuerId = addressToIssuerId[issuerAddress];
        return issuers[issuerId];
    }

    function getIssuerIdByAddress(address issuerAddress) external view returns (uint256) {
        return addressToIssuerId[issuerAddress];
    }

    function isIssuerActive(uint256 issuerId) external view returns (bool) {
        return issuers[issuerId].isActive;
    }

    function isAddressActiveIssuer(address issuerAddress) external view returns (bool) {
        uint256 issuerId = addressToIssuerId[issuerAddress];
        if (issuerId == 0) return false;
        return issuers[issuerId].isActive;
    }
}
