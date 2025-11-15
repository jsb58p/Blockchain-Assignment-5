import "dotenv/config";
import { artifacts } from "hardhat";
import { createWalletClient, createPublicClient, http, getAddress } from "viem";
import { privateKeyToAccount } from "viem/accounts";

// Environment variables
const RPC_URL = process.env.RPC_URL!;
const CHAIN_ID = Number(process.env.CHAIN_ID!);
const PRIVATE_KEY = process.env.PRIVATE_KEY!;

// Check for missing environment variables
if (!RPC_URL || !CHAIN_ID || !PRIVATE_KEY) {
  console.error('Missing the following environment variables:');
  if (!RPC_URL) console.error('  RPC_URL');
  if (!CHAIN_ID) console.error('  CHAIN_ID');
  if (!PRIVATE_KEY) console.error('  PRIVATE_KEY');
  throw new Error("Missing env vars");
}

async function main() {
  // Define the blockchain network
  const chain = {
    id: CHAIN_ID,
    name: `didlab-${CHAIN_ID}`,
    nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
    rpcUrls: { default: { http: [RPC_URL] } },
  } as const;

  // Create account from private key
  const account = privateKeyToAccount(PRIVATE_KEY as `0x${string}`);

  // Create wallet and public clients
  const wallet = createWalletClient({ 
    account, 
    chain, 
    transport: http(RPC_URL) 
  });

  const publicClient = createPublicClient({ 
    chain, 
    transport: http(RPC_URL) 
  });

  console.log("\n╔════════════════════════════════════════════════════════════════╗");
  console.log("║         Group 4 - SensorSeal Contract Deployment              ║");
  console.log("╚════════════════════════════════════════════════════════════════╝");
  console.log(`Network: ${chain.name} (Chain ID: ${CHAIN_ID})`);
  console.log(`Deployer: ${account.address}`);
  console.log(`RPC: ${RPC_URL}`);
  console.log("════════════════════════════════════════════════════════════════\n");

  // ===== Deploy DidLabBadge =====
  console.log("📝 Deploying DidLabBadge...");
  const badgeArtifact = await artifacts.readArtifact("DidLabBadge");
  
  const badgeHash = await wallet.deployContract({
    abi: badgeArtifact.abi,
    bytecode: badgeArtifact.bytecode as `0x${string}`,
    args: [],
    gasPrice: 20_000_000_000n,
  });

  console.log(`  ↳ Transaction: ${badgeHash}`);
  const badgeReceipt = await publicClient.waitForTransactionReceipt({ 
    hash: badgeHash 
  });
  const badgeAddress = badgeReceipt.contractAddress!;
  console.log(`  ✓ DidLabBadge deployed at: ${badgeAddress}`);
  console.log(`  ✓ Block: ${badgeReceipt.blockNumber}`);
  console.log(`  ✓ Gas used: ${badgeReceipt.gasUsed}\n`);

  // ===== Summary =====
  console.log("════════════════════════════════════════════════════════════════");
  console.log("✅ DidLabBadge deployed successfully!");
  console.log("════════════════════════════════════════════════════════════════\n");

  console.log("📋 Contract Address:\n");
  console.log(`DidLabBadge: ${badgeAddress}\n`);

  console.log("════════════════════════════════════════════════════════════════");
  console.log("📝 Add this to your backend/.env file:\n");
  console.log(`DIDLAB_BADGE_ADDRESS=${badgeAddress}`);
  console.log(`BREACH_RECIPIENT=${account.address}`);
  console.log("════════════════════════════════════════════════════════════════\n");

  console.log("🔑 Admin Role Info:");
  console.log(`  The deployer (${account.address}) has DEFAULT_ADMIN_ROLE on DidLabBadge.`);
  console.log("\n════════════════════════════════════════════════════════════════");
}

main().catch((e) => {
  console.error("\n❌ Deployment failed:");
  console.error(e);
  process.exit(1);
});
