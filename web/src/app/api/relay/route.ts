import { parseSignature, type Address, type Hex } from "viem";
import { ipOf, json, limited, relayer, revertReason, send } from "@/lib/server";

export const dynamic = "force-dynamic";

type Body = {
  kind: "pay" | "fares"; id: string; from: Address; amount: string;
  validAfter: string; validBefore: string; salt: Hex; signature: Hex;
};

/** Submits a driver's signed EIP-3009 authorization. The relayer pays gas but cannot change payee or amount. */
export async function POST(req: Request) {
  if (!relayer) return json({ error: "Relayer not configured (RELAYER_PRIVATE_KEY)" }, 503);
  if (limited(ipOf(req))) return json({ error: "Too many requests" }, 429);
  try {
    const b = (await req.json()) as Body;
    const { v, r, s, yParity } = parseSignature(b.signature);
    const fn = b.kind === "fares" ? "depositFaresWithAuthorization" : "payWithAuthorization";
    const res = await send(relayer, fn, [
      BigInt(b.id), b.from, BigInt(b.amount), BigInt(b.validAfter), BigInt(b.validBefore), b.salt,
      Number(v ?? BigInt(yParity + 27)), r, s,
    ]);
    return json(res);
  } catch (e) {
    return json({ error: revertReason(e) }, 400);
  }
}
