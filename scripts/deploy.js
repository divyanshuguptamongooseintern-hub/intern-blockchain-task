const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying with account:", deployer.address);

  const IssuerRegistry = await hre.ethers.getContractFactory("IssuerRegistry");
  const issuerRegistry = await IssuerRegistry.deploy();
  await issuerRegistry.waitForDeployment();
  const issuerRegistryAddr = await issuerRegistry.getAddress();
  console.log("IssuerRegistry deployed:", issuerRegistryAddr);

  const TemplateRegistry = await hre.ethers.getContractFactory("TemplateRegistry");
  const templateRegistry = await TemplateRegistry.deploy();
  await templateRegistry.waitForDeployment();
  const templateRegistryAddr = await templateRegistry.getAddress();
  console.log("TemplateRegistry deployed:", templateRegistryAddr);

  const CertificateRegistry = await hre.ethers.getContractFactory("CertificateRegistry");
  const certificateRegistry = await CertificateRegistry.deploy(issuerRegistryAddr, templateRegistryAddr);
  await certificateRegistry.waitForDeployment();
  const certificateRegistryAddr = await certificateRegistry.getAddress();
  console.log("CertificateRegistry deployed:", certificateRegistryAddr);

  const addresses = {
    network: hre.network.name,
    issuerRegistry: issuerRegistryAddr,
    templateRegistry: templateRegistryAddr,
    certificateRegistry: certificateRegistryAddr,
  };

  fs.writeFileSync(
    path.join(__dirname, "..", "deployed-addresses.json"),
    JSON.stringify(addresses, null, 2)
  );
  console.log("\nSaved addresses to deployed-addresses.json");
  console.log(addresses);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
