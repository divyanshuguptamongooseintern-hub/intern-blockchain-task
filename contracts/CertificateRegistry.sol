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
        uint256 templateId;
        uint256 issuerId;
        address issuerPublicKey;   // address derived from issuer's signing key
        string[] dataFields;       // values matching the template's templateFields, in order
        bytes32 certHash;          // keccak256 hash of the certificate data
        bytes signature;           // issuer's signature over certHash
        uint256 issuedAt;
        bool revoked;
    }

    mapping(bytes32 => Certificate) private certificates; // keyed by certHash

    event CertificateIssued(
        bytes32 indexed certHash,
        uint256 indexed issuerId,
        uint256 indexed templateId,
        address issuerPublicKey
    );
    event CertificateRevoked(bytes32 indexed certHash, uint256 indexed issuerId);

    constructor(address _issuerRegistry, address _templateRegistry) {
        issuerRegistry = IssuerRegistry(_issuerRegistry);
        templateRegistry = TemplateRegistry(_templateRegistry);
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
        require(
            certHash == keccak256(abi.encode(templateId, issuerId, dataFields)),
            "CertificateRegistry: hash does not match data"
        );

        address recovered = recoverSigner(certHash, signature);
        require(recovered == issuerPublicKey, "CertificateRegistry: bad signature");

        certificates[certHash] = Certificate({
            templateId: templateId,
            issuerId: issuerId,
            issuerPublicKey: issuerPublicKey,
            dataFields: dataFields,
            certHash: certHash,
            signature: signature,
            issuedAt: block.timestamp,
            revoked: false
        });

        emit CertificateIssued(certHash, issuerId, templateId, issuerPublicKey);
    }

    function revokeCertificate(bytes32 certHash) external {
        Certificate storage c = certificates[certHash];
        require(c.issuedAt != 0, "CertificateRegistry: not found");
        require(c.issuerPublicKey == msg.sender, "CertificateRegistry: not the issuer");
        c.revoked = true;
        emit CertificateRevoked(certHash, c.issuerId);
    }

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
        address recovered = recoverSigner(certHash, signature);
        bool sigMatches = (recovered == issuerPublicKey);

        Certificate memory c = certificates[certHash];
        found = c.issuedAt != 0;
        isRevoked = c.revoked;
        cert = c;

        issuerData = issuerRegistry.getIssuerByAddress(issuerPublicKey);
        bool issuerActive = issuerData.isActive;

        isValid = sigMatches && issuerActive && found && !isRevoked;

        if (found) {
            templateData = templateRegistry.getTemplate(c.templateId);
        }
    }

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
