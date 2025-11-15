// sign.js
import { Wallet } from "ethers";
import fs from "fs";

(async () => {
  const msg = fs.readFileSync("siwe.txt", "utf8");
  const sig = await new Wallet(process.env.PRIVATE_KEY).signMessage(msg);
  console.log(sig);
})();
