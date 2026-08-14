// One-off sanity check script (not part of the project) — compiles the
// contracts directly with solc-js, bypassing Hardhat's compiler downloader
// (this sandbox's network egress blocks binaries.soliditylang.org, but a
// normal dev machine won't have that restriction, so `npx hardhat compile`
// will work fine there).
const fs = require("fs");
const path = require("path");
const solc = require("solc");

function findImports(importPath) {
  const local = path.join(__dirname, "contracts", importPath);
  if (fs.existsSync(local)) return { contents: fs.readFileSync(local, "utf8") };

  const nodeModulesPath = path.join(__dirname, "node_modules", importPath);
  if (fs.existsSync(nodeModulesPath)) return { contents: fs.readFileSync(nodeModulesPath, "utf8") };

  return { error: "File not found: " + importPath };
}

const files = ["AxonUSD.sol", "AxonMarketplace.sol"];
const sources = {};
for (const f of files) {
  sources[f] = { content: fs.readFileSync(path.join(__dirname, "contracts", f), "utf8") };
}

const input = {
  language: "Solidity",
  sources,
  settings: {
    optimizer: { enabled: true, runs: 200 },
    evmVersion: "cancun",
    outputSelection: { "*": { "*": ["abi"] } },
  },
};

const output = JSON.parse(solc.compile(JSON.stringify(input), { import: findImports }));

let hasError = false;
if (output.errors) {
  for (const err of output.errors) {
    if (err.severity === "error") {
      hasError = true;
      console.error(err.formattedMessage);
    } else {
      console.warn(err.formattedMessage);
    }
  }
}

if (!hasError) {
  console.log("✅ All contracts compiled successfully with no errors.");
  for (const f of files) {
    const contractNames = Object.keys(output.contracts[f] || {});
    console.log(`  ${f}: ${contractNames.join(", ")}`);
  }
} else {
  process.exit(1);
}
