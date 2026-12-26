import { ethers, artifacts, network } from "hardhat";
import * as fs from "fs";
import * as path from "path";

const ARBITRUM_SEPOLIA = {
  chainId: 421614,
  usdc: "0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d",
  klerosCore: "0xE8442307d36e9bf6aB27F1A009F95CE8E11C3479",
  evidenceModule: "0xA88A9a25cE7f1d8b3941dA3b322Ba91D009E1397",
  disputeTemplateRegistry: "0xe763d31Cb096B4bc7294012B78FC7F148324ebcb",
  explorer: "https://sepolia.arbiscan.io",
};

async function main() {
  if (network.config.chainId !== ARBITRUM_SEPOLIA.chainId) {
    throw new Error(
      `Refusing to deploy: expected Arbitrum Sepolia chainId ${ARBITRUM_SEPOLIA.chainId}, got ${network.config.chainId}`
    );
  }

  if (!process.env.DEPLOYER_PRIVATE_KEY) {
    throw new Error("DEPLOYER_PRIVATE_KEY is missing. Copy .env.example to .env and fill it in.");
  }

  const [deployer] = await ethers.getSigners();
  console.log("Network:", network.name, "chainId", network.config.chainId);
  console.log("Deployer:", deployer.address);

  const Factory = await ethers.getContractFactory("AgentTrustEscrow");
  const escrow = await Factory.deploy(
    ARBITRUM_SEPOLIA.usdc,
    ARBITRUM_SEPOLIA.klerosCore,
    ARBITRUM_SEPOLIA.evidenceModule,
    ARBITRUM_SEPOLIA.disputeTemplateRegistry
  );
  await escrow.waitForDeployment();

  const address = await escrow.getAddress();
  const artifact = await artifacts.readArtifact("AgentTrustEscrow");

  const outDir = path.resolve(__dirname, "..", "..", "shared", "abi");
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, "AgentTrustEscrow.json");
  const payload = {
    contractName: "AgentTrustEscrow",
    address,
    chainId: ARBITRUM_SEPOLIA.chainId,
    network: "arbitrumSepolia",
    usdc: ARBITRUM_SEPOLIA.usdc,
    klerosCore: ARBITRUM_SEPOLIA.klerosCore,
    evidenceModule: ARBITRUM_SEPOLIA.evidenceModule,
    disputeTemplateRegistry: ARBITRUM_SEPOLIA.disputeTemplateRegistry,
    abi: artifact.abi,
  };
  fs.writeFileSync(outFile, JSON.stringify(payload, null, 2));

  const cost = await escrow.getArbitrationCost();
  const templateId = await escrow.templateId();
  console.log("AgentTrustEscrow deployed:", address);
  console.log("Registered Kleros templateId:", templateId.toString());
  console.log("Live arbitration cost (wei):", cost.toString());
  console.log("Wrote ABI:", outFile);
  console.log("Arbiscan:", `${ARBITRUM_SEPOLIA.explorer}/address/${address}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
