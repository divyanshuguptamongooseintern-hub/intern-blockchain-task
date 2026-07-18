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

  const certHash = "0x355b2049b08d9ef50bfdc68be20bdff7846828f4ff6b88690d40b48ff9236aea";
  const signature = "0x13061d515711fed95dadfbf679e60bb0ab7db8ba6ebabe182fe05072db583a584a383ae57f4c72a74142cc5c3df731ecee8b0d82b3fc99487f49a930b07ae8921c";

  const oldIssuer = "0x125008F70BC5832f24557A6af7EFB8eDA673cd74";
  const newIssuer = "0x8F4D5B6f6792A5B7DFe77E41C99ADdCFbA5ED04C";

  const certificateRegistry = await hre.ethers.getContractAt(
    "CertificateRegistry",
    addresses.certificateRegistry
  );

  async function checkIssuer(label, issuerAddress) {
    console.log(`\n=== Verifying with ${label} (${issuerAddress}) ===`);
    const result = await certificateRegistry.verifyCertificate(certHash, signature, issuerAddress);
    const [isValid, found, isRevoked, cert, issuerData] = result;
    console.log("Valid:      ", isValid);
    console.log("Found on-chain:", found);
    console.log("Revoked:    ", isRevoked);
    if (found && Number(issuerData.issuerId) !== 0) {
      console.log("Issuer Name:", issuerData.issuerName);
      console.log("Issuer Active:", issuerData.isActive);
    }
  }

  await checkIssuer("Original Issuer (Old Address)", oldIssuer);
  await checkIssuer("Updated Issuer (New Address)", newIssuer);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
