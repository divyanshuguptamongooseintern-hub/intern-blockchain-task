// Creates a template in TemplateRegistry.
// Usage: npx hardhat run scripts/createTemplate.js --network amoy
const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const addresses = JSON.parse(
    fs.readFileSync(path.join(__dirname, "..", "deployed-addresses.json"), "utf8")
  );

  const [owner] = await hre.ethers.getSigners();
  const templateRegistry = await hre.ethers.getContractAt("TemplateRegistry", addresses.templateRegistry, owner);

  // --- Edit the field list for this template ---
  const templateFields = ["employeeName", "employeeJoinDate", "employeeLastWorking", "designation"];
  // ----------------------------------------------

  const tx = await templateRegistry.createTemplate(templateFields);
  const receipt = await tx.wait();

  const event = receipt.logs
    .map((l) => {
      try { return templateRegistry.interface.parseLog(l); } catch { return null; }
    })
    .find((e) => e && e.name === "TemplateCreated");

  console.log("Template created. templateId =", event.args.templateId.toString());
  console.log("Fields:", templateFields);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
