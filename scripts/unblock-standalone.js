// scripts/unblock-type-aware.js (ESM, ethers v6)
import 'dotenv/config';
import { ethers } from 'ethers';

const RPC_URL  = process.env.RPC_URL || 'https://eth.didlab.org';
const CHAIN_ID = Number(process.env.CHAIN_ID || 252501);
const PK       = process.env.PRIVATE_KEY;
if (!RPC_URL || !PK) throw new Error('Missing RPC_URL or PRIVATE_KEY in .env');

const provider = new ethers.JsonRpcProvider(RPC_URL, { name: 'didlab', chainId: CHAIN_ID });
const wallet   = new ethers.Wallet(PK, provider);
const addr     = await wallet.getAddress();

// Counts: 'latest' = number of mined txs (so earliest pending nonce == this count)
const minedCount   = await provider.getTransactionCount(addr, 'latest');
const pendingCount = await provider.getTransactionCount(addr, 'pending');
const firstPending = minedCount;
const hasQueue     = pendingCount > minedCount;

console.log({ address: addr, minedCount, pendingCount, hasQueue, firstPending });
if (!hasQueue) { console.log('No pending queue detected.'); process.exit(0); }

// Hefty bumps (gwei) and big gasLimits to beat any prior attempt
const gasLimits = [2_000_000, 4_000_000, 6_000_000, 9_000_000];
const type2Fees = [ // [maxFee, tip] in gwei
  [150_000,  50_000],
  [300_000, 100_000],
  [600_000, 200_000],
  [1_200_000, 400_000],
];
const legacyGwei = [150_000, 300_000, 600_000, 1_200_000];

const isUnder = (e) => (e?.shortMessage || e?.message || '').toLowerCase().includes('underprice');
const isCoalesce = (e) => (e?.shortMessage || e?.message || '').toLowerCase().includes('coalesce') ||
                          (e?.shortMessage || e?.message || '').toLowerCase().includes('different') ||
                          (e?.shortMessage || e?.message || '').toLowerCase().includes('type');

for (let i = 0; i < gasLimits.length; i++) {
  // Try TYPE-2 (EIP-1559) first — if original was type-2 this will coalesce
  try {
    const [maxFee, tip] = type2Fees[i];
    const tx = await wallet.sendTransaction({
      to: addr,
      value: 0,
      nonce: firstPending,
      gasLimit: gasLimits[i],
      maxFeePerGas: ethers.parseUnits(String(maxFee), 'gwei'),
      maxPriorityFeePerGas: ethers.parseUnits(String(tip), 'gwei'),
      type: 2,
    });
    console.log(`Sent type-2 @ maxFee=${maxFee} tip=${tip} gwei`, tx.hash);
    const rc = await provider.waitForTransaction(tx.hash);
    console.log('Mined in block:', rc.blockNumber);
    const m2 = await provider.getTransactionCount(addr, 'latest');
    const p2 = await provider.getTransactionCount(addr, 'pending');
    console.log({ mined2: m2, pending2: p2, cleared: p2 <= m2 });
    process.exit(0);
  } catch (e) {
    if (isCoalesce(e)) {
      console.log('Type-2 refused (likely original is legacy). Will try legacy next...');
    } else if (isUnder(e)) {
      console.log('Type-2 underpriced at this step, bumping...');
      // try next bump round (continue)
    } else {
      console.log('Type-2 error:', e?.shortMessage || e?.message || e);
    }
  }

  // Try LEGACY (type:0) with the same bump round
  try {
    const g = legacyGwei[i];
    const tx = await wallet.sendTransaction({
      to: addr,
      value: 0,
      nonce: firstPending,
      gasLimit: gasLimits[i],
      gasPrice: ethers.parseUnits(String(g), 'gwei'),
      type: 0,
    });
    console.log(`Sent legacy @ ${g} gwei`, tx.hash);
    const rc = await provider.waitForTransaction(tx.hash);
    console.log('Mined in block:', rc.blockNumber);
    const m2 = await provider.getTransactionCount(addr, 'latest');
    const p2 = await provider.getTransactionCount(addr, 'pending');
    console.log({ mined2: m2, pending2: p2, cleared: p2 <= m2 });
    process.exit(0);
  } catch (e) {
    if (isUnder(e)) {
      console.log('Legacy underpriced at this step, bumping...');
    } else {
      console.log('Legacy error:', e?.shortMessage || e?.message || e);
    }
  }
}

console.error('All attempts failed. Consider switching to a fresh burner wallet temporarily.');
process.exit(1);
