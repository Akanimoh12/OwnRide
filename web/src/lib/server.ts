import "server-only";
import { BaseError, ContractFunctionRevertedError, createPublicClient, createWalletClient, http, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { chain, rpcUrl, txType } from "./chain";
import { ownRideAbi } from "./abi";
import { OWNRIDE } from "./config";
import type { Agreement } from "./agreement";

const key = (name: string) => {
  const v = process.env[name];
  return v ? privateKeyToAccount((v.startsWith("0x") ? v : `0x${v}`) as Hex) : undefined;
};

export const relayer = key("RELAYER_PRIVATE_KEY");
export const tracker = key("TRACKER_PRIVATE_KEY");
export const assistant = key("ASSISTANT_PRIVATE_KEY") ?? relayer;

export const publicClient = createPublicClient({ chain, transport: http(rpcUrl) });
export const walletFor = (account: NonNullable<typeof relayer>) =>
  createWalletClient({ account, chain, transport: http(rpcUrl) });

export async function readAgreement(id: bigint) {
  return (await publicClient.readContract({ address: OWNRIDE, abi: ownRideAbi, functionName: "getAgreement", args: [id] })) as unknown as Agreement;
}

/** Simulate, then send, so reverts come back as readable custom-error names. */
export async function send(account: NonNullable<typeof relayer>, functionName: string, args: readonly unknown[]) {
  const { request } = await publicClient.simulateContract({
    account, address: OWNRIDE, abi: ownRideAbi, functionName: functionName as never, args: args as never,
  });
  const hash = await walletFor(account).writeContract({ ...(request as object), type: txType } as never);
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  return { hash, status: receipt.status };
}

export function revertReason(e: unknown) {
  if (e instanceof BaseError) {
    const r = e.walk((x) => x instanceof ContractFunctionRevertedError);
    if (r instanceof ContractFunctionRevertedError) return r.data?.errorName ?? r.reason ?? r.shortMessage;
    return e.shortMessage;
  }
  return e instanceof Error ? e.message : String(e);
}

const hits = new Map<string, { n: number; t: number }>();
/** Small in-memory limit per caller. For multi-instance production use a shared store (e.g. Upstash). */
export function limited(ip: string, max = 30, windowMs = 60_000) {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now - h.t > windowMs) return hits.set(ip, { n: 1, t: now }), false;
  return ++h.n > max;
}

export const json = (body: unknown, status = 200) => Response.json(body, { status });
export const ipOf = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
