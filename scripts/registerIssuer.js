// Registers an issuer in IssuerRegistry.
// Usage: npx hardhat run scripts/registerIssuer.js --network amoy
const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

const REGISTRATION_TYPES = ["PrivateLimited", "PublicLimited", "LLP", "LLC"];

async function main() {
  const addresses = JSON.parse(
    fs.readFileSync(path.join(__dirname, "..", "deployed-addresses.json"), "utf8")
  );

  const [owner] = await hre.ethers.getSigners();
  const issuerRegistry = await hre.ethers.getContractAt("IssuerRegistry", addresses.issuerRegistry, owner);

  // --- Edit these values for the issuer you want to register ---
  const issuerName = "Acme Skills Academy Pvt Ltd";
  const registrationNumber = "U74999MH2020PTC123456";
  const registrationType = REGISTRATION_TYPES.indexOf("PrivateLimited"); // 0..3
  const dateOfEstablishment = Math.floor(new Date("2020-01-15").getTime() / 1000);
  const issuerAddress = "0x9F08633ce2681D6187ACBaD2D5cbCe51A1217d44"; // the issuer's own address (their "public key")
  // ---------------------------------------------------------------

  const tx = await issuerRegistry.registerIssuer(
    issuerName,
    registrationNumber,
    registrationType,
    dateOfEstablishment,
    issuerAddress
  );
  const receipt = await tx.wait();

  const event = receipt.logs
    .map((l) => {
      try { return issuerRegistry.interface.parseLog(l); } catch { return null; }
    })
    .find((e) => e && e.name === "IssuerRegistered");

  console.log("Issuer registered. issuerId =", event.args.issuerId.toString());
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
