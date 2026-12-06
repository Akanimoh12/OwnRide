import { parseUnits, erc20Abi } from "viem";
import { ownRideAbi } from "@/lib/abi";
import { OWNRIDE, OWNRIDE_DOMAIN, TUSD8 } from "@/lib/config";
import { trackerTypes } from "@/lib/eip3009";
import { ipOf, json, limited, publicClient, relayer, revertReason, send, tracker } from "@/lib/server";

export const dynamic = "force-dynamic";

const tokenAbi = [
  ...erc20Abi,
  { type: "error", name: "ERC20InsufficientBalance", inputs: [{ name: "sender", type: "address" }, { name: "balance", type: "uint256" }, { name: "needed", type: "uint256" }] },
] as const;

const ATTACKER = "0x000000000000000000000000000000000000bad0" as const;

/**
 * Simulates the vehicle's tracker. "pay": the tracker signs TrackerPay for the current period and the
 * relayer submits it (the tracker holds no gas and no money). "attack": uses the same key to try to move
 * money elsewhere; every attempt is simulated on-chain and the revert reasons are returned.
 */
export async function POST(req: Request) {
  if (!tracker || !relayer) return json({ error: "Tracker or relayer key not configured" }, 503);
  if (limited(ipOf(req))) return json({ error: "Too many requests" }, 429);
  const { id, action } = (await req.json()) as { id: string; action: "pay" | "attack" };
  const agreementId = BigInt(id);

  if (action === "pay") {
    try {
      const slot = await publicClient.readContract({ address: OWNRIDE, abi: ownRideAbi, functionName: "currentSlot", args: [agreementId] });
      const signature = await tracker.signTypedData({ domain: OWNRIDE_DOMAIN, types: trackerTypes, primaryType: "TrackerPay", message: { id: agreementId, slot } });
      return json(await send(relayer, "trackerPayWithSig", [agreementId, signature]));
    } catch (e) {
      return json({ error: revertReason(e) }, 400);
    }
  }

  const attempts = [
    { label: "Withdraw the vehicle's fares", run: () => publicClient.simulateContract({ account: tracker, address: OWNRIDE, abi: ownRideAbi, functionName: "withdrawFares", args: [agreementId, parseUnits("1", 6)] }) },
    { label: "Point the agreement at a new tracker", run: () => publicClient.simulateContract({ account: tracker, address: OWNRIDE, abi: ownRideAbi, functionName: "setTracker", args: [agreementId, ATTACKER, 0n] }) },
    { label: "Send 500 tUSD8 to 0xBAD0", run: () => publicClient.simulateContract({ account: tracker, address: TUSD8, abi: tokenAbi, functionName: "transfer", args: [ATTACKER, parseUnits("500", 6)] }) },
  ];
  const results = [];
  for (const a of attempts) {
    try {
      await a.run();
      results.push({ label: a.label, blocked: false, reason: "Succeeded" });
    } catch (e) {
      results.push({ label: a.label, blocked: true, reason: revertReason(e) });
    }
  }
  return json({ tracker: tracker.address, results });
}
