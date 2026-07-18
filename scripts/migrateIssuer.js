const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const addresses = JSON.parse(
    fs.readFileSync(path.join(__dirname, "..", "deployed-addresses.json"), "utf8")
  );

  const newIssuerAddress = "0x8F4D5B6f6792A5B7DFe77E41C99ADdCFbA5ED04C"; // Account 3

  if (!process.env.ISSUER_PRIVATE_KEY) {
    throw new Error("Set ISSUER_PRIVATE_KEY in .env");
  }

  const currentIssuerWallet = new hre.ethers.Wallet(process.env.ISSUER_PRIVATE_KEY, hre.ethers.provider);
  console.log("Current active issuer address:", currentIssuerWallet.address);

  const certificateRegistry = await hre.ethers.getContractAt(
    "CertificateRegistry",
    addresses.certificateRegistry,
    currentIssuerWallet
  );

  console.log(`Migrating all certificates of ${currentIssuerWallet.address} to ${newIssuerAddress}...`);

  const tx = await certificateRegistry.migrateIssuer(newIssuerAddress);
  await tx.wait();

  console.log("Migration executed successfully!");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
