const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying with account:", deployer.address);

  const AxonUSD = await hre.ethers.getContractFactory("AxonUSD");
  const asset = await AxonUSD.deploy();
  await asset.waitForDeployment();
  console.log("AxonUSD deployed:", await asset.getAddress());

  const AxonMarketplace = await hre.ethers.getContractFactory("AxonMarketplace");
  const marketplace = await AxonMarketplace.deploy(await asset.getAddress());
  await marketplace.waitForDeployment();
  console.log("AxonMarketplace deployed:", await marketplace.getAddress());

  console.log("\nDone. Save these addresses for the frontend .env:");
  console.log("VITE_AXON_ASSET_ADDRESS=" + (await asset.getAddress()));
  console.log("VITE_AXON_MARKETPLACE_ADDRESS=" + (await marketplace.getAddress()));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
