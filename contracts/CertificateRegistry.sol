// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./IssuerRegistry.sol";
import "./TemplateRegistry.sol";

/// @title CertificateRegistry
/// @notice Anchors issued certificates on-chain: which template they used,
///         which issuer issued them, the actual field data, the hash of
///         that data, the issuer's signature over the hash, and the
///         issuer's public key (address) so anyone can verify independently
///         of the registry lookup as well as through it.
contract CertificateRegistry {
    IssuerRegistry public issuerRegistry;
    TemplateRegistry public templateRegistry;

    struct Certificate {
        uint256 certificateId;
        uint256 templateId;
        uint256 issuerId;
        address issuerPublicKey;         // Current authorized issuer address
        address originalIssuerPublicKey; // Address that signed the certificate (original issuer)
        string[] dataFields;             // values matching the template's templateFields, in order
        bytes32 certHash;                // keccak256 hash of the certificate data
        bytes signature;                 // issuer's signature over certHash
        uint256 issuedAt;
        bool revoked;
    }

    mapping(bytes32 => Certificate) private certificates; // keyed by certHash

    // 1.1-srt
    uint256 public nextCertificateId;
    mapping(uint256 => bytes32) public certificateIdToHash; // keyed by certificateId
    // 1.1-end

    // 2.1-srt
    mapping(address => address) public issuerMigration; // old address => new address
    // 2.1-end

    event CertificateIssued(
        uint256 indexed certificateId,
        bytes32 indexed certHash,
        uint256 indexed issuerId,
        uint256 templateId,
        address issuerPublicKey
    );
    event CertificateRevoked(bytes32 indexed certHash, uint256 indexed issuerId);
    
    // 2.2-srt
    event IssuerMigrated(address indexed oldIssuer, address indexed newIssuer);
    // 2.2-end

    constructor(address _issuerRegistry, address _templateRegistry) {
        issuerRegistry = IssuerRegistry(_issuerRegistry);
        templateRegistry = TemplateRegistry(_templateRegistry);
        // 1.2-srt
        nextCertificateId = 1;
        // 1.2-end
    }

    /// @notice Anchor a certificate on-chain. `certHash` and `signature` are
    ///         produced off-chain: certHash = keccak256(encoded dataFields),
    ///         signature = issuer signing certHash with their private key.
    function issueCertificate(
        uint256 templateId,
        uint256 issuerId,
        address issuerPublicKey,
        string[] calldata dataFields,
        bytes32 certHash,
        bytes calldata signature
    ) external {
        IssuerRegistry.Issuer memory issuer = issuerRegistry.getIssuer(issuerId);
        require(issuer.isActive, "CertificateRegistry: issuer not active");
        require(issuer.issuerAddress == issuerPublicKey, "CertificateRegistry: public key mismatch");
        require(certificates[certHash].issuedAt == 0, "CertificateRegistry: already issued");
        // 2.3-srt
        // An issuer who has migrated their certificates cannot issue new ones
        require(issuerMigration[issuerPublicKey] == address(0), "CertificateRegistry: issuer has migrated");
        // 2.3-end
        require(
            certHash == keccak256(abi.encode(templateId, issuerId, dataFields)),
            "CertificateRegistry: hash does not match data"
        );

        address recovered = recoverSigner(certHash, signature);
        require(recovered == issuerPublicKey, "CertificateRegistry: bad signature");

        // 1.3-srt
        uint256 certId = nextCertificateId;
        nextCertificateId = certId + 1;
        certificateIdToHash[certId] = certHash;
        // 1.3-end

        certificates[certHash] = Certificate({
            certificateId: certId,
            templateId: templateId,
            issuerId: issuerId,
            issuerPublicKey: issuerPublicKey,
            // 2.4-srt
            originalIssuerPublicKey: issuerPublicKey,
            // 2.4-end
            dataFields: dataFields,
            certHash: certHash,
            signature: signature,
            issuedAt: block.timestamp,
            revoked: false
        });

        emit CertificateIssued(certId, certHash, issuerId, templateId, issuerPublicKey);
    }

    function revokeCertificate(bytes32 certHash) external {
        Certificate storage c = certificates[certHash];
        require(c.issuedAt != 0, "CertificateRegistry: not found");
        address activeIssuer = getCurrentIssuerAddress(c.originalIssuerPublicKey);
        require(msg.sender == activeIssuer, "CertificateRegistry: not the issuer");
        c.revoked = true;
        emit CertificateRevoked(certHash, c.issuerId);
    }

    // 2.5-srt
    /// @notice Traverses the migration chain for a given original issuer to find the current active address.
    function getCurrentIssuerAddress(address originalIssuer) public view returns (address) {
        address current = originalIssuer;
        address next = issuerMigration[current];
        while (next != address(0)) {
            current = next;
            next = issuerMigration[current];
        }
        return current;
    }

    /// @notice Checks if a target address lies anywhere along the migration chain of an original issuer.
    function isAddressInMigrationChain(address startAddress, address targetAddress) public view returns (bool) {
        address current = startAddress;
        while (current != address(0)) {
            if (current == targetAddress) {
                return true;
            }
            current = issuerMigration[current];
        }
        return false;
    }

    /// @notice Allows the current active issuer to migrate all their certificates to a new active issuer address.
    function migrateIssuer(address newIssuerPublicKey) external {
        // Must be currently registered and active in IssuerRegistry
        require(issuerRegistry.isAddressActiveIssuer(msg.sender), "CertificateRegistry: sender not active issuer");
        // New address must also be a registered and active issuer
        require(issuerRegistry.isAddressActiveIssuer(newIssuerPublicKey), "CertificateRegistry: new issuer not active");
        // Cannot migrate to self
        require(msg.sender != newIssuerPublicKey, "CertificateRegistry: cannot migrate to self");
        // Cannot migrate if sender has already migrated
        require(issuerMigration[msg.sender] == address(0), "CertificateRegistry: already migrated");

        // Prevent loop/cycle creation
        address current = newIssuerPublicKey;
        while (current != address(0)) {
            require(current != msg.sender, "CertificateRegistry: cycle detected");
            current = issuerMigration[current];
        }

        issuerMigration[msg.sender] = newIssuerPublicKey;

        emit IssuerMigrated(msg.sender, newIssuerPublicKey);
    }
    // 2.5-end

    /// @notice Pass the certHash, signature, and claimed issuer public key.
    ///         Returns whether it verifies, plus the full certificate,
    ///         issuer registry data, and template data in one call.
    function verifyCertificate(
        bytes32 certHash,
        bytes calldata signature,
        address issuerPublicKey
    )
        external
        view
        returns (
            bool isValid,
            bool found,
            bool isRevoked,
            Certificate memory cert,
            IssuerRegistry.Issuer memory issuerData,
            TemplateRegistry.Template memory templateData
        )
    {
        Certificate memory c = certificates[certHash];
        found = c.issuedAt != 0;
        isRevoked = c.revoked;
        cert = c;

        if (!found) {
            return (false, false, false, c, issuerData, templateData);
        }

        address recovered = recoverSigner(certHash, signature);
        // Cryptographic signature check always validates against the original signer
        bool sigMatchesOriginal = (recovered == c.originalIssuerPublicKey);

        // Claimed issuer must be part of the migration chain starting from the original signer
        bool isAuthorizedClaimedIssuer = isAddressInMigrationChain(c.originalIssuerPublicKey, issuerPublicKey);

        // Find the current active issuer endpoint via migration redirection
        address currentIssuer = getCurrentIssuerAddress(c.originalIssuerPublicKey);

        // Fetch CURRENT active issuer profile details for UI display
        issuerData = issuerRegistry.getIssuerByAddress(currentIssuer);
        bool currentIssuerActive = issuerData.isActive;

        // Verify if the verifier's input address is an active issuer
        bool claimedIssuerActive = issuerRegistry.isAddressActiveIssuer(issuerPublicKey);

        isValid = sigMatchesOriginal && isAuthorizedClaimedIssuer && claimedIssuerActive && currentIssuerActive && !isRevoked;

        if (found) {
            templateData = templateRegistry.getTemplate(c.templateId);
        }
    }

    // 1.4-srt
    /// @notice Pass only the unique certificate ID.
    ///         Looks up the certificate and returns whether it verifies on-chain,
    ///         along with the full certificate data, issuer data, and template data.
    function verifyCertificateById(uint256 certificateId)
        external
        view
        returns (
            bool isValid,
            bool found,
            bool isRevoked,
            Certificate memory cert,
            IssuerRegistry.Issuer memory issuerData,
            TemplateRegistry.Template memory templateData
        )
    {
        bytes32 certHash = certificateIdToHash[certificateId];
        Certificate memory c = certificates[certHash];
        found = c.issuedAt != 0;

        if (!found) {
            return (false, false, false, c, issuerData, templateData);
        }

        address recovered = recoverSigner(certHash, c.signature);
        bool sigMatchesOriginal = (recovered == c.originalIssuerPublicKey);

        address currentIssuer = getCurrentIssuerAddress(c.originalIssuerPublicKey);

        isRevoked = c.revoked;
        cert = c;

        // Fetch CURRENT active issuer profile details
        issuerData = issuerRegistry.getIssuerByAddress(currentIssuer);
        bool currentIssuerActive = issuerData.isActive;

        isValid = sigMatchesOriginal && currentIssuerActive && !isRevoked;
        templateData = templateRegistry.getTemplate(c.templateId);
    }
    // 1.4-end

    function getCertificate(bytes32 certHash) external view returns (Certificate memory) {
        return certificates[certHash];
    }

    /// @dev EIP-191 personal_sign recovery. Off-chain signing must use
    ///      `signMessage` (ethers.js) over certHash so the prefix matches.
    function recoverSigner(bytes32 certHash, bytes memory signature) public pure returns (address) {
        bytes32 ethSignedHash = keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", certHash));
        (bytes32 r, bytes32 s, uint8 v) = splitSignature(signature);
        return ecrecover(ethSignedHash, v, r, s);
    }

    function splitSignature(bytes memory sig) internal pure returns (bytes32 r, bytes32 s, uint8 v) {
        require(sig.length == 65, "CertificateRegistry: invalid signature length");
        assembly {
            r := mload(add(sig, 32))
            s := mload(add(sig, 64))
            v := byte(0, mload(add(sig, 96)))
        }
        if (v < 27) {
            v += 27;
        }
    }
}
