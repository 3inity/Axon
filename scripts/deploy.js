const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying with account:", deployer.address);

  // Deploy (or point at) the settlement stablecoin. Set ASSET_ADDRESS to use
  // an existing token (e.g. real bridged USDT on BOT Chain Mainnet,
  // 0xaBabc7Ddc03e501d190C676BF3d92ef0e6e87a3C — verify on scan.botchain.ai
  // before trusting any address, including this one) instead of deploying a
  // fresh AxonUSD. Leave it unset to deploy a free, freely-mintable AxonUSD
  // (fine for testnet/demo use).
  let assetAddress = process.env.ASSET_ADDRESS;
  if (assetAddress) {
    console.log("Using existing settlement token:", assetAddress);
  } else {
    const AxonUSD = await hre.ethers.getContractFactory("AxonUSD");
    const asset = await AxonUSD.deploy();
    await asset.waitForDeployment();
    assetAddress = await asset.getAddress();
    console.log("AxonUSD deployed:", assetAddress);
  }

  const AxonMarketplace = await hre.ethers.getContractFactory("AxonMarketplace");
  const marketplace = await AxonMarketplace.deploy(assetAddress);
  await marketplace.waitForDeployment();
  console.log("AxonMarketplace deployed:", await marketplace.getAddress());

  console.log("\nDone. Save these addresses for the frontend .env:");
  console.log("VITE_AXON_ASSET_ADDRESS=" + assetAddress);
  console.log("VITE_AXON_MARKETPLACE_ADDRESS=" + (await marketplace.getAddress()));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
