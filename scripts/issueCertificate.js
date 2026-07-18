// Issuer-side flow: build certificate data -> hash it -> sign the hash with
// the issuer's private key -> anchor hash + signature on-chain.
// Usage: ISSUER_PRIVATE_KEY=0x... npx hardhat run scripts/issueCertificate.js --network amoy
const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const addresses = JSON.parse(
    fs.readFileSync(path.join(__dirname, "..", "deployed-addresses.json"), "utf8")
  );

  // --- Edit these for the certificate being issued ---
  const templateId = 1;
  const issuerId = 1;
  const dataFields = ["Jane Doe", "01-01-2021", "31-06-2026", "Sr. Software Engineer"];
  // -----------------------------------------------------

  if (!process.env.ISSUER_PRIVATE_KEY) {
    throw new Error("Set ISSUER_PRIVATE_KEY env var to the issuer's private key");
  }
  const issuerWallet = new hre.ethers.Wallet(process.env.ISSUER_PRIVATE_KEY, hre.ethers.provider);
  console.log("Issuer address (public key):", issuerWallet.address);

  // 1. Hash the certificate data. This encoding MUST match what the
  //    contract recomputes: keccak256(abi.encode(templateId, issuerId, dataFields)).
  const abiCoder = hre.ethers.AbiCoder.defaultAbiCoder();
  const encoded = abiCoder.encode(
    ["uint256", "uint256", "string[]"],
    [templateId, issuerId, dataFields]
  );
  const certHash = hre.ethers.keccak256(encoded);
  console.log("Certificate hash:", certHash);

  // 2. Sign the hash with the issuer's private key (EIP-191 personal_sign,
  //    matches contract's recoverSigner which expects the "\x19Ethereum
  //    Signed Message:\n32" prefix).
  const signature = await issuerWallet.signMessage(hre.ethers.getBytes(certHash));
  console.log("Signature:", signature);

  // 3. Anchor on-chain.
  const certificateRegistry = await hre.ethers.getContractAt(
    "CertificateRegistry",
    addresses.certificateRegistry,
    issuerWallet
  );

  const tx = await certificateRegistry.issueCertificate(
    templateId,
    issuerId,
    issuerWallet.address,
    dataFields,
    certHash,
    signature
  );
  const receipt = await tx.wait();

  const event = receipt.logs
    .map((l) => {
      try { return certificateRegistry.interface.parseLog(l); } catch { return null; }
    })
    .find((e) => e && e.name === "CertificateIssued");

  const certificateId = event ? event.args.certificateId.toString() : "Unknown";

  console.log("\nCertificate issued on-chain.");
  console.log("Unique Certificate ID:", certificateId);
  console.log("Give the holder these details to prove/verify later:");
  console.log("  certificateId:  ", certificateId);
  console.log("  certHash:       ", certHash);
  console.log("  signature:      ", signature);
  console.log("  issuerPublicKey:", issuerWallet.address);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
