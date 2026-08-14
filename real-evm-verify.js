// Real-EVM verification harness (not part of the project; sandbox-only).
//
// Hardhat's own `compile` task tries to download the solc binary from
// binaries.soliditylang.org, which this sandbox's network egress blocks.
// This script sidesteps that entirely: it compiles the contracts directly
// with solc-js (pure JS, no binary download) to get ABI + bytecode, then
// deploys and drives them through Hardhat's in-process EVM node via
// ethers.ContractFactory — a real EVM, real transactions, real revert
// reasons, just without Hardhat's own compile step.
//
// Run with:  npx hardhat run real-evm-verify.js --network hardhat --no-compile
const fs = require("fs");
const path = require("path");
const solc = require("solc");
const hre = require("hardhat");
const assert = require("assert");

function findImports(importPath) {
  const local = path.join(__dirname, "contracts", importPath);
  if (fs.existsSync(local)) return { contents: fs.readFileSync(local, "utf8") };
  const nodeModulesPath = path.join(__dirname, "node_modules", importPath);
  if (fs.existsSync(nodeModulesPath)) return { contents: fs.readFileSync(nodeModulesPath, "utf8") };
  return { error: "File not found: " + importPath };
}

function compile(files, extraSources) {
  const sources = { ...extraSources };
  for (const f of files) {
    sources[f] = { content: fs.readFileSync(path.join(__dirname, "contracts", f), "utf8") };
  }
  const input = {
    language: "Solidity",
    sources,
    settings: {
      optimizer: { enabled: true, runs: 200 },
      evmVersion: "cancun",
      outputSelection: { "*": { "*": ["abi", "evm.bytecode.object"] } },
    },
  };
  const output = JSON.parse(solc.compile(JSON.stringify(input), { import: findImports }));
  if (output.errors) {
    const fatal = output.errors.filter((e) => e.severity === "error");
    if (fatal.length) {
      fatal.forEach((e) => console.error(e.formattedMessage));
      throw new Error("Compilation failed");
    }
  }
  return output;
}

// Stand-in for "an already-deployed real token" (like bridged USDT, which
// uses 6 decimals and has no public mint()) to prove the ASSET_ADDRESS
// deploy path and decimals-aware frontend math both work correctly with a
// non-18-decimal token — see the two USDT-path tests below.
const SIX_DECIMAL_TOKEN_SOURCE = `
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
contract SixDecimalToken is ERC20 {
    constructor() ERC20("Stand-in USDT", "USDT") {
        _mint(msg.sender, 1_000_000 * 10 ** decimals());
    }
    function decimals() public pure override returns (uint8) {
        return 6;
    }
}
`;

async function main() {
  const output = compile(["AxonUSD.sol", "AxonMarketplace.sol"]);
  const usdArtifact = output.contracts["AxonUSD.sol"]["AxonUSD"];
  const marketArtifact = output.contracts["AxonMarketplace.sol"]["AxonMarketplace"];
  const tokenOutput = compile([], { "SixDecimalToken.sol": { content: SIX_DECIMAL_TOKEN_SOURCE } });
  const sixDecArtifact = tokenOutput.contracts["SixDecimalToken.sol"]["SixDecimalToken"];

  const [deployer, operator, attestor, user1, user2] = await hre.ethers.getSigners();

  async function deploy(artifact, args, signer) {
    const factory = new hre.ethers.ContractFactory(artifact.abi, artifact.evm.bytecode.object, signer);
    const c = await factory.deploy(...args);
    await c.waitForDeployment();
    return c;
  }

  const PRICE = hre.ethers.parseEther("100");
  const PERIOD = 30 * 24 * 60 * 60;

  async function fresh() {
    const asset = await deploy(usdArtifact, [], deployer);
    const market = await deploy(marketArtifact, [await asset.getAddress()], deployer);
    await (await asset.mint(user1.address, hre.ethers.parseEther("10000"))).wait();
    await (await asset.mint(user2.address, hre.ethers.parseEther("10000"))).wait();
    return { asset, market };
  }

  async function increaseTime(seconds) {
    await hre.network.provider.send("evm_increaseTime", [seconds]);
    await hre.network.provider.send("evm_mine");
  }

  let passed = 0;
  async function test(name, fn) {
    try {
      await fn();
      passed++;
      console.log(`  ✅ ${name}`);
    } catch (e) {
      console.error(`  ❌ ${name}`);
      console.error("     " + e.message);
      process.exitCode = 1;
    }
  }

  console.log("Axon real-EVM verification\n");

  await test("registers an agent with the caller as operator", async () => {
    const { market } = await fresh();
    await (await market.connect(operator).registerAgent("Signal Bot", "ipfs://meta", PRICE, PERIOD, attestor.address)).wait();
    const agent = await market.getAgent(0);
    assert.strictEqual(agent.operator, operator.address);
    assert.strictEqual(agent.attestor, attestor.address);
    assert.strictEqual(agent.active, true);
    assert.strictEqual(agent.pricePerPeriod, PRICE);
  });

  await test("escrows payment in the contract on subscribe", async () => {
    const { asset, market } = await fresh();
    await (await market.connect(operator).registerAgent("Signal Bot", "ipfs://meta", PRICE, PERIOD, attestor.address)).wait();
    await (await asset.connect(user1).approve(await market.getAddress(), PRICE)).wait();
    await (await market.connect(user1).subscribe(0)).wait();
    assert.strictEqual(await asset.balanceOf(await market.getAddress()), PRICE);
    const agent = await market.getAgent(0);
    assert.strictEqual(agent.subscriberCount, 1n);
  });

  await test("releases escrow to operator on attestor completion, updates reputation", async () => {
    const { asset, market } = await fresh();
    await (await market.connect(operator).registerAgent("Signal Bot", "ipfs://meta", PRICE, PERIOD, attestor.address)).wait();
    await (await asset.connect(user1).approve(await market.getAddress(), PRICE)).wait();
    await (await market.connect(user1).subscribe(0)).wait();

    const balBefore = await asset.balanceOf(operator.address);
    await (await market.connect(attestor).completeSubscription(0)).wait();
    const balAfter = await asset.balanceOf(operator.address);

    assert.strictEqual(balAfter - balBefore, PRICE);
    const agent = await market.getAgent(0);
    assert.strictEqual(agent.completedPeriods, 1n);
    assert.strictEqual(agent.totalRevenue, PRICE);
    assert.strictEqual(await market.completionRateBps(0), 10000n);
  });

  await test("rejects completion from a non-attestor", async () => {
    const { asset, market } = await fresh();
    await (await market.connect(operator).registerAgent("Signal Bot", "ipfs://meta", PRICE, PERIOD, attestor.address)).wait();
    await (await asset.connect(user1).approve(await market.getAddress(), PRICE)).wait();
    await (await market.connect(user1).subscribe(0)).wait();

    let reverted = false;
    try {
      await market.connect(user2).completeSubscription(0);
    } catch (e) {
      reverted = /not attestor/.test(e.message);
    }
    assert.ok(reverted, "expected revert with 'Axon: not attestor'");
  });

  await test("blocks a refund claim before period + grace elapses", async () => {
    const { asset, market } = await fresh();
    await (await market.connect(operator).registerAgent("Signal Bot", "ipfs://meta", PRICE, PERIOD, attestor.address)).wait();
    await (await asset.connect(user1).approve(await market.getAddress(), PRICE)).wait();
    await (await market.connect(user1).subscribe(0)).wait();

    let reverted = false;
    try {
      await market.connect(user1).claimRefund(0);
    } catch (e) {
      reverted = /too early/.test(e.message);
    }
    assert.ok(reverted, "expected revert with 'Axon: too early'");
  });

  await test("lets subscriber reclaim payment if attestor never confirms", async () => {
    const { asset, market } = await fresh();
    await (await market.connect(operator).registerAgent("Signal Bot", "ipfs://meta", PRICE, PERIOD, attestor.address)).wait();
    await (await asset.connect(user1).approve(await market.getAddress(), PRICE)).wait();
    await (await market.connect(user1).subscribe(0)).wait();

    await increaseTime(PERIOD + 3 * 24 * 60 * 60 + 1);

    const balBefore = await asset.balanceOf(user1.address);
    await (await market.connect(user1).claimRefund(0)).wait();
    const balAfter = await asset.balanceOf(user1.address);
    assert.strictEqual(balAfter - balBefore, PRICE);
  });

  await test("prevents double-completion and refund-after-completion", async () => {
    const { asset, market } = await fresh();
    await (await market.connect(operator).registerAgent("Signal Bot", "ipfs://meta", PRICE, PERIOD, attestor.address)).wait();
    await (await asset.connect(user1).approve(await market.getAddress(), PRICE)).wait();
    await (await market.connect(user1).subscribe(0)).wait();
    await (await market.connect(attestor).completeSubscription(0)).wait();

    let reverted1 = false;
    try {
      await market.connect(attestor).completeSubscription(0);
    } catch (e) {
      reverted1 = /not active/.test(e.message);
    }
    assert.ok(reverted1, "expected second completion to revert");

    await increaseTime(PERIOD + 3 * 24 * 60 * 60 + 1);
    let reverted2 = false;
    try {
      await market.connect(user1).claimRefund(0);
    } catch (e) {
      reverted2 = /not active/.test(e.message);
    }
    assert.ok(reverted2, "expected refund-after-completion to revert");
  });

  await test("prevents subscribing to a paused agent", async () => {
    const { asset, market } = await fresh();
    await (await market.connect(operator).registerAgent("Signal Bot", "ipfs://meta", PRICE, PERIOD, attestor.address)).wait();
    await (await market.connect(operator).setActive(0, false)).wait();
    await (await asset.connect(user1).approve(await market.getAddress(), PRICE)).wait();

    let reverted = false;
    try {
      await market.connect(user1).subscribe(0);
    } catch (e) {
      reverted = /agent inactive/.test(e.message);
    }
    assert.ok(reverted, "expected revert with 'Axon: agent inactive'");
  });

  await test("only the operator can change attestor or pause", async () => {
    const { market } = await fresh();
    await (await market.connect(operator).registerAgent("Signal Bot", "ipfs://meta", PRICE, PERIOD, attestor.address)).wait();

    let reverted1 = false;
    try {
      await market.connect(user1).setAttestor(0, user1.address);
    } catch (e) {
      reverted1 = /not operator/.test(e.message);
    }
    assert.ok(reverted1, "expected setAttestor revert");

    let reverted2 = false;
    try {
      await market.connect(user1).setActive(0, false);
    } catch (e) {
      reverted2 = /not operator/.test(e.message);
    }
    assert.ok(reverted2, "expected setActive revert");
  });

  await test("ASSET_ADDRESS path: AxonMarketplace works with an existing 6-decimal token, like real USDT", async () => {
    // Mirrors exactly what deploy.js does when ASSET_ADDRESS is set: skip
    // deploying AxonUSD, wire the marketplace straight to the existing token.
    const usdtStandIn = await deploy(sixDecArtifact, [], deployer);
    assert.strictEqual(await usdtStandIn.decimals(), 6n);
    const market = await deploy(marketArtifact, [await usdtStandIn.getAddress()], deployer);

    const price = hre.ethers.parseUnits("100", 6); // 100 * 10^6, NOT 10^18
    await (await market.connect(operator).registerAgent("Signal Bot", "ipfs://meta", price, PERIOD, attestor.address)).wait();

    await (await usdtStandIn.transfer(user1.address, price)).wait(); // SixDecimalToken has no public mint()
    await (await usdtStandIn.connect(user1).approve(await market.getAddress(), price)).wait();
    await (await market.connect(user1).subscribe(0)).wait();
    assert.strictEqual(
      await usdtStandIn.balanceOf(await market.getAddress()),
      price,
      "6-decimal escrow amount should be exact, no 10^12 drift"
    );

    const balBefore = await usdtStandIn.balanceOf(operator.address);
    await (await market.connect(attestor).completeSubscription(0)).wait();
    const balAfter = await usdtStandIn.balanceOf(operator.address);
    assert.strictEqual(balAfter - balBefore, price, "operator should receive the exact 6-decimal amount");

    const agent = await market.getAgent(0);
    assert.strictEqual(agent.totalRevenue, price);
  });

  await test("ASSET_ADDRESS path: refund returns funds in correct 6-decimal units", async () => {
    const usdtStandIn = await deploy(sixDecArtifact, [], deployer);
    const market = await deploy(marketArtifact, [await usdtStandIn.getAddress()], deployer);

    const price = hre.ethers.parseUnits("250", 6);
    await (await market.connect(operator).registerAgent("Signal Bot", "ipfs://meta", price, PERIOD, attestor.address)).wait();
    await (await usdtStandIn.transfer(user1.address, price)).wait();
    await (await usdtStandIn.connect(user1).approve(await market.getAddress(), price)).wait();
    await (await market.connect(user1).subscribe(0)).wait();

    await increaseTime(PERIOD + 3 * 24 * 60 * 60 + 1);
    const balBefore = await usdtStandIn.balanceOf(user1.address);
    await (await market.connect(user1).claimRefund(0)).wait();
    const balAfter = await usdtStandIn.balanceOf(user1.address);
    assert.strictEqual(balAfter - balBefore, price, "refund should return the exact 6-decimal amount, no mismatch");
  });

  console.log(`\n${passed} test(s) passed on a real in-process EVM (Hardhat network).`);
  if (process.exitCode === 1) {
    console.log("Some tests FAILED — see above.");
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
