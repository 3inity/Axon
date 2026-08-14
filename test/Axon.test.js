const { expect } = require("chai");
const { ethers, network } = require("hardhat");

async function increaseTime(seconds) {
  await network.provider.send("evm_increaseTime", [seconds]);
  await network.provider.send("evm_mine");
}

describe("Axon", function () {
  let asset, market, deployer, operator, attestor, user1, user2;
  const PRICE = ethers.parseEther("100");
  const PERIOD = 30 * 24 * 60 * 60; // 30 days

  beforeEach(async function () {
    [deployer, operator, attestor, user1, user2] = await ethers.getSigners();

    const AxonUSD = await ethers.getContractFactory("AxonUSD");
    asset = await AxonUSD.deploy();
    await asset.waitForDeployment();

    const AxonMarketplace = await ethers.getContractFactory("AxonMarketplace");
    market = await AxonMarketplace.deploy(await asset.getAddress());
    await market.waitForDeployment();

    await asset.mint(user1.address, ethers.parseEther("10000"));
    await asset.mint(user2.address, ethers.parseEther("10000"));
  });

  async function registerAgent(signer = operator) {
    const tx = await market
      .connect(signer)
      .registerAgent("Signal Bot", "ipfs://meta", PRICE, PERIOD, attestor.address);
    await tx.wait();
    return 0; // first agent id
  }

  it("registers an agent with the caller as operator", async function () {
    await registerAgent();
    const agent = await market.getAgent(0);
    expect(agent.operator).to.equal(operator.address);
    expect(agent.attestor).to.equal(attestor.address);
    expect(agent.active).to.equal(true);
    expect(agent.pricePerPeriod).to.equal(PRICE);
  });

  it("lets a user subscribe, escrowing payment in the contract", async function () {
    await registerAgent();
    await asset.connect(user1).approve(await market.getAddress(), PRICE);
    await expect(market.connect(user1).subscribe(0))
      .to.emit(market, "Subscribed");

    expect(await asset.balanceOf(await market.getAddress())).to.equal(PRICE);
    const agent = await market.getAgent(0);
    expect(agent.subscriberCount).to.equal(1n);
  });

  it("releases escrow to the operator when the attestor completes the subscription", async function () {
    await registerAgent();
    await asset.connect(user1).approve(await market.getAddress(), PRICE);
    await market.connect(user1).subscribe(0);

    const balBefore = await asset.balanceOf(operator.address);
    await expect(market.connect(attestor).completeSubscription(0))
      .to.emit(market, "SubscriptionCompleted");
    const balAfter = await asset.balanceOf(operator.address);

    expect(balAfter - balBefore).to.equal(PRICE);
    const agent = await market.getAgent(0);
    expect(agent.completedPeriods).to.equal(1n);
    expect(agent.totalRevenue).to.equal(PRICE);
    expect(await market.completionRateBps(0)).to.equal(10_000n);
  });

  it("rejects completion from anyone other than the agent's attestor", async function () {
    await registerAgent();
    await asset.connect(user1).approve(await market.getAddress(), PRICE);
    await market.connect(user1).subscribe(0);

    await expect(market.connect(user2).completeSubscription(0)).to.be.revertedWith("Axon: not attestor");
  });

  it("blocks a refund claim before the period + grace window has elapsed", async function () {
    await registerAgent();
    await asset.connect(user1).approve(await market.getAddress(), PRICE);
    await market.connect(user1).subscribe(0);

    await expect(market.connect(user1).claimRefund(0)).to.be.revertedWith("Axon: too early");
  });

  it("lets the subscriber reclaim payment if the attestor never confirms delivery", async function () {
    await registerAgent();
    await asset.connect(user1).approve(await market.getAddress(), PRICE);
    await market.connect(user1).subscribe(0);

    await increaseTime(PERIOD + 3 * 24 * 60 * 60 + 1);

    const balBefore = await asset.balanceOf(user1.address);
    await expect(market.connect(user1).claimRefund(0)).to.emit(market, "SubscriptionRefunded");
    const balAfter = await asset.balanceOf(user1.address);

    expect(balAfter - balBefore).to.equal(PRICE);
  });

  it("prevents double-completion or refund-after-completion", async function () {
    await registerAgent();
    await asset.connect(user1).approve(await market.getAddress(), PRICE);
    await market.connect(user1).subscribe(0);
    await market.connect(attestor).completeSubscription(0);

    await expect(market.connect(attestor).completeSubscription(0)).to.be.revertedWith("Axon: not active");
    await increaseTime(PERIOD + 3 * 24 * 60 * 60 + 1);
    await expect(market.connect(user1).claimRefund(0)).to.be.revertedWith("Axon: not active");
  });

  it("prevents subscribing to an agent the operator has paused", async function () {
    await registerAgent();
    await market.connect(operator).setActive(0, false);

    await asset.connect(user1).approve(await market.getAddress(), PRICE);
    await expect(market.connect(user1).subscribe(0)).to.be.revertedWith("Axon: agent inactive");
  });

  it("only lets the operator change the attestor or pause the agent", async function () {
    await registerAgent();
    await expect(market.connect(user1).setAttestor(0, user1.address)).to.be.revertedWith("Axon: not operator");
    await expect(market.connect(user1).setActive(0, false)).to.be.revertedWith("Axon: not operator");
  });
});
