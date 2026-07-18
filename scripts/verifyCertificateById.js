const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

const REGISTRATION_TYPES = ["PrivateLimited", "PublicLimited", "LLP", "LLC"];

async function main() {
  const addresses = JSON.parse(
    fs.readFileSync(path.join(__dirname, "..", "deployed-addresses.json"), "utf8")
  );

  // --- Change the ID you want to verify ---
  const certificateId = 1;
  // ----------------------------------------

  const certificateRegistry = await hre.ethers.getContractAt(
    "CertificateRegistry",
    addresses.certificateRegistry
  );

  console.log(`Verifying Certificate ID: ${certificateId}...`);

  const result = await certificateRegistry.verifyCertificateById(certificateId);
  const [isValid, found, isRevoked, cert, issuerData, templateData] = result;

  console.log("\n=== Verification Result ===");
  console.log("Valid:      ", isValid);
  console.log("Found on-chain:", found);
  console.log("Revoked:    ", isRevoked);

  if (found) {
    console.log("\n--- Certificate ---");
    console.log("templateId:              ", cert.templateId.toString());
    console.log("issuerId:                ", cert.issuerId.toString());
    console.log("originalIssuerPublicKey: ", cert.originalIssuerPublicKey);
    console.log("currentIssuerPublicKey:  ", cert.issuerPublicKey);
    console.log("dataFields:              ", cert.dataFields);
    console.log("issuedAt:                ", new Date(Number(cert.issuedAt) * 1000).toISOString());

    console.log("\n--- Active Custodian (from Registry) ---");
    console.log("issuerId:            ", issuerData.issuerId.toString());
    console.log("issuerName:          ", issuerData.issuerName);
    console.log("registrationNumber:  ", issuerData.registrationNumber);
    console.log("registrationType:    ", REGISTRATION_TYPES[Number(issuerData.registrationType)]);
    console.log("isActive:            ", issuerData.isActive);

    console.log("\n--- Template ---");
    console.log("templateId:    ", templateData.templateId.toString());
    console.log("templateFields:", templateData.templateFields);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
