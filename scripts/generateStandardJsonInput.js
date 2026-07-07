// Generates the "Solidity (Standard-Json-Input)" file Polygonscan asks for
// when you verify a contract manually through its web UI, instead of via
// `npx hardhat verify`. One JSON file is produced per contract, matching the
// exact compiler version + optimizer settings used in hardhat.config.js.
//
// Usage: node scripts/generateStandardJsonInput.js
// Output: verification-json/<ContractName>.json  (one per contract)
//
// On Polygonscan (https://amoy.polygonscan.com -> your contract -> "Verify
// and Publish"):
//   1. Compiler type: Solidity (Standard-Json-Input)
//   2. Compiler version: v0.8.24+commit.<whatever matches> (pick 0.8.24)
//   3. Upload the matching JSON file from verification-json/
//   4. It will ask you to confirm the contract name — pick e.g.
//      "contracts/CertificateRegistry.sol:CertificateRegistry"

const fs = require("fs");
const path = require("path");

const CONTRACTS_DIR = path.join(__dirname, "..", "contracts");
const OUT_DIR = path.join(__dirname, "..", "verification-json");

// Must match hardhat.config.js "solidity.settings"
const OPTIMIZER_SETTINGS = { enabled: true, runs: 200 };

// Every contract needs ALL the source files it imports included in the
// same input JSON, even if you're only verifying one of them.
const ALL_SOURCE_FILES = ["IssuerRegistry.sol", "TemplateRegistry.sol", "CertificateRegistry.sol"];

// Which contract to treat as the "entry point" for each output file.
// (Polygonscan verifies per-contract, but needs every file it depends on.)
const CONTRACTS_TO_VERIFY = ["IssuerRegistry", "TemplateRegistry", "CertificateRegistry"];

function buildSources() {
  const sources = {};
  for (const file of ALL_SOURCE_FILES) {
    sources[file] = { content: fs.readFileSync(path.join(CONTRACTS_DIR, file), "utf8") };
  }
  return sources;
}

function main() {
  if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR);

  const sources = buildSources();

  const standardJsonInput = {
    language: "Solidity",
    sources,
    settings: {
      optimizer: OPTIMIZER_SETTINGS,
      outputSelection: {
        "*": {
          "*": ["abi", "evm.bytecode", "evm.deployedBytecode", "metadata"],
        },
      },
    },
  };

  // Polygonscan wants one JSON per contract you verify, but the "sources"
  // object is identical each time (it just needs every file present).
  for (const contractName of CONTRACTS_TO_VERIFY) {
    const outPath = path.join(OUT_DIR, `${contractName}.json`);
    fs.writeFileSync(outPath, JSON.stringify(standardJsonInput, null, 2));
    console.log(`Wrote ${outPath}`);
  }

  console.log("\nCompiler version to select on Polygonscan: v0.8.24 (matching hardhat.config.js)");
  console.log("Optimizer: enabled, 200 runs");
  console.log("\nWhen prompted for contract name on Polygonscan, use e.g.:");
  console.log("  contracts/CertificateRegistry.sol:CertificateRegistry");
}

main();
