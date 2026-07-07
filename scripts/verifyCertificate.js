// Verifier-side flow: given certHash, signature, and the claimed issuer
// public key (address), call verifyCertificate() which checks the signature
// AND returns the issuer's registry data + template in one call.
// Usage: node scripts/verifyCertificate.js (read-only, no gas needed — can
// also be run via `npx hardhat run scripts/verifyCertificate.js --network amoy`)
const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

const REGISTRATION_TYPES = ["PrivateLimited", "PublicLimited", "LLP", "LLC"];

async function main() {
  const addresses = JSON.parse(
    fs.readFileSync(path.join(__dirname, "..", "deployed-addresses.json"), "utf8")
  );

  // --- Paste in what was given to you when the certificate was issued ---
  const certHash = "0x355b2049b08d9ef50bfdc68be20bdff7846828f4ff6b88690d40b48ff9236aea";
  const signature = "0x350a73c06293c7b74a03083e247df03c3e8251c0b58e7b9d7300e74100567329342b36aa60114f2ff63b9187cf144db296e7191f2a6bbd500ea1568496e2bc291c";
  const issuerPublicKey = "0x9F08633ce2681D6187ACBaD2D5cbCe51A1217d44";
  // ------------------------------------------------------------------------

  const certificateRegistry = await hre.ethers.getContractAt(
    "CertificateRegistry",
    addresses.certificateRegistry
  );

  const result = await certificateRegistry.verifyCertificate(certHash, signature, issuerPublicKey);

  const [isValid, found, isRevoked, cert, issuerData, templateData] = result;

  console.log("=== Verification Result ===");
  console.log("Valid:      ", isValid);
  console.log("Found on-chain:", found);
  console.log("Revoked:    ", isRevoked);

  if (found) {
    console.log("\n--- Certificate ---");
    console.log("templateId:", cert.templateId.toString());
    console.log("issuerId:  ", cert.issuerId.toString());
    console.log("dataFields:", cert.dataFields);
    console.log("issuedAt:  ", new Date(Number(cert.issuedAt) * 1000).toISOString());
  }

  console.log("\n--- Issuer (from Registry) ---");
  console.log("issuerId:            ", issuerData.issuerId.toString());
  console.log("issuerName:          ", issuerData.issuerName);
  console.log("registrationNumber:  ", issuerData.registrationNumber);
  console.log("registrationType:    ", REGISTRATION_TYPES[Number(issuerData.registrationType)]);
  console.log("dateOfEstablishment: ", new Date(Number(issuerData.dateOfEstablishment) * 1000).toISOString());
  console.log("issuerAddress:       ", issuerData.issuerAddress);
  console.log("isActive:            ", issuerData.isActive);

  if (found) {
    console.log("\n--- Template ---");
    console.log("templateId:    ", templateData.templateId.toString());
    console.log("templateFields:", templateData.templateFields);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
