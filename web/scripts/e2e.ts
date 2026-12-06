/**
 * End-to-end run of the full OwnRide flow, on Aevum testnet or a local anvil chain.
 *   npm run e2e                         (uses .env.local; chain from NEXT_PUBLIC_CHAIN_ID)
 * Writes every transaction hash to ../runs/<chainId>-e2e.json for the README and judges.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { BaseError, ContractFunctionRevertedError, createPublicClient, createTestClient, createWalletClient, erc20Abi, http, parseSignature, parseUnits, toHex, zeroHash, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";

for (const f of [".env.local", ".env"]) {
  if (!existsSync(f)) continue;
  for (const line of readFileSync(f, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

const { chain, rpcUrl, txType, explorerTx } = await import("../src/lib/chain");
const { OWNRIDE, TUSD8, OWNRIDE_DOMAIN, TUSD8_DOMAIN } = await import("../src/lib/config");
const { ownRideAbi } = await import("../src/lib/abi");
const { receiveTypes, trackerTypes, PURPOSE } = await import("../src/lib/eip3009");

const ANVIL = [
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80",
  "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
  "0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a",
  "0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6",
  "0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926a",
] as const;
const local = chain.id === 31337;
const k = (name: string, i: number) => privateKeyToAccount(((process.env[name] || (local ? ANVIL[i] : "")) as Hex) || (() => { throw new Error(`Set ${name}`); })());
const owner = k("OWNER_PRIVATE_KEY", 0), driver = k("DRIVER_PRIVATE_KEY", 1), tracker = k("TRACKER_PRIVATE_KEY", 2), relayer = k("RELAYER_PRIVATE_KEY", 4);
const arbiter = process.env.ARBITER_ADDRESS || privateKeyToAccount(ANVIL[3]).address;

const pub = createPublicClient({ chain, transport: http(rpcUrl) });
const wallet = (account: typeof owner) => createWalletClient({ account, chain, transport: http(rpcUrl) });
const usd = (v: string) => parseUnits(v, 6);
const log: { step: string; hash?: Hex; result?: string; link?: string }[] = [];

async function tx(step: string, account: typeof owner, functionName: string, args: readonly unknown[]) {
  const { request } = await pub.simulateContract({ account, address: OWNRIDE, abi: ownRideAbi, functionName: functionName as never, args: args as never });
  const hash = await wallet(account).writeContract({ ...(request as object), type: txType } as never);
  const r = await pub.waitForTransactionReceipt({ hash });
  if (r.status !== "success") throw new Error(`${step} failed`);
  log.push({ step, hash, link: explorerTx(hash) });
  console.log(`  ok  ${step}  ${hash}`);
  return r;
}

async function expectRevert(step: string, account: typeof owner, functionName: string, args: readonly unknown[]) {
  try {
    await pub.simulateContract({ account, address: OWNRIDE, abi: ownRideAbi, functionName: functionName as never, args: args as never });
    throw new Error(`${step}: expected a revert`);
  } catch (e) {
    const r = e instanceof BaseError ? e.walk((x) => x instanceof ContractFunctionRevertedError) : null;
    const name = r instanceof ContractFunctionRevertedError ? r.data?.errorName ?? r.reason : (e as Error).message;
    if (String(name).includes("expected a revert")) throw e;
    log.push({ step, result: `reverted: ${name}` });
    console.log(`  ok  ${step}  -> reverted ${name}`);
  }
}

async function gasless(kind: "pay" | "fares", id: bigint, amount: bigint, step: string) {
  const salt = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const nonce = await pub.readContract({ address: OWNRIDE, abi: ownRideAbi, functionName: "authNonce", args: [id, PURPOSE[kind], salt] });
  const validBefore = BigInt(Math.floor(Date.now() / 1000) + 3600) + (local ? 10n ** 6n : 0n);
  const sig = await driver.signTypedData({ domain: TUSD8_DOMAIN, types: receiveTypes, primaryType: "ReceiveWithAuthorization", message: { from: driver.address, to: OWNRIDE, value: amount, validAfter: 0n, validBefore, nonce } });
  const { r, s, v, yParity } = parseSignature(sig);
  return tx(step, relayer, kind === "fares" ? "depositFaresWithAuthorization" : "payWithAuthorization", [id, driver.address, amount, 0n, validBefore, salt, Number(v ?? BigInt(yParity + 27)), r, s]);
}

async function nextPeriod(id: bigint) {
  const start = await pub.readContract({ address: OWNRIDE, abi: ownRideAbi, functionName: "currentSlot", args: [id] });
  if (local) {
    const test = createTestClient({ chain, mode: "anvil", transport: http(rpcUrl) });
    await test.increaseTime({ seconds: 61 });
    await test.mine({ blocks: 1 });
    return;
  }
  process.stdout.write("  ..  waiting for the next period");
  while ((await pub.readContract({ address: OWNRIDE, abi: ownRideAbi, functionName: "currentSlot", args: [id] })) <= start) {
    await new Promise((r) => setTimeout(r, 5000));
    process.stdout.write(".");
  }
  console.log();
}

console.log(`OwnRide e2e on ${chain.name} (${chain.id})\n  contract ${OWNRIDE}\n  token    ${TUSD8}`);
const bal = await pub.readContract({ address: TUSD8, abi: erc20Abi, functionName: "balanceOf", args: [driver.address] });
if (bal < usd("1.2")) throw new Error(`Driver ${driver.address} needs at least 1.2 tUSD8 (has ${Number(bal) / 1e6}). Use the QDay Discord /faucet.`);

const created = await tx("Owner lists a keke and mints the title", owner, "createAgreement", [{
  driver: driver.address, tracker: tracker.address, trackerAgentId: 0n, arbiter, assistant: relayer.address, kind: 1,
  model: "Bajaj RE", plate: "PHC 219 TR", vinHash: zeroHash,
  terms: { price: usd("1"), deposit: usd("0.2"), instalment: usd("0.2"), period: 60, grace: 30, extension: 30, maxExtensions: 1 },
}]);
const id = (await pub.readContract({ address: OWNRIDE, abi: ownRideAbi, functionName: "nextId" })) - 1n;
void created;

await gasless("pay", id, usd("0.2"), "Driver pays the deposit, gasless (EIP-3009 via relayer)");
await gasless("fares", id, usd("0.2"), "Driver loads fares into the vehicle wallet, gasless");
await expectRevert("Stolen tracker key tries to withdraw fares", tracker, "withdrawFares", [id, usd("0.2")]);
await expectRevert("Stolen tracker key tries to swap in a new tracker", tracker, "setTracker", [id, tracker.address, 0n]);
await expectRevert("Tracker tries to pay twice in the deposit period", tracker, "trackerPay", [id]);
await nextPeriod(id);
const slot = await pub.readContract({ address: OWNRIDE, abi: ownRideAbi, functionName: "currentSlot", args: [id] });
const tsig = await tracker.signTypedData({ domain: OWNRIDE_DOMAIN, types: trackerTypes, primaryType: "TrackerPay", message: { id, slot } });
await tx("Tracker pays the instalment from fares (signed, relayed, no gas)", relayer, "trackerPayWithSig", [id, tsig]);
await tx("Assistant grants one extension within the owner's limit", relayer, "extend", [id]);
await expectRevert("Assistant tries a second extension", relayer, "extend", [id]);
await gasless("pay", id, usd("0.6"), "Driver pays the rest, gasless");

const titleOwner = await pub.readContract({ address: OWNRIDE, abi: ownRideAbi, functionName: "ownerOf", args: [id] });
if (titleOwner.toLowerCase() !== driver.address.toLowerCase()) throw new Error("Title did not transfer");
log.push({ step: "Title NFT now owned by the driver", result: titleOwner });
console.log(`  ok  Title #${id} now belongs to the driver ${titleOwner}`);

mkdirSync("../runs", { recursive: true });
const file = `../runs/${chain.id}-e2e.json`;
writeFileSync(file, JSON.stringify({ chainId: chain.id, contract: OWNRIDE, token: TUSD8, agreementId: String(id), at: new Date().toISOString(), steps: log }, null, 2));
console.log(`\nAll steps passed. Written to ${file.replace("../", "")}`);
