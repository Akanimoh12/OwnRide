"use client";

import { useEffect, useState } from "react";
import { useAccount, useReadContract, useReadContracts, useSignTypedData, useWriteContract, usePublicClient } from "wagmi";
import type { Address } from "viem";
import { ownRideAbi } from "@/lib/abi";
import { OWNRIDE } from "@/lib/config";
import { txType } from "@/lib/chain";
import type { Agreement } from "@/lib/agreement";
import { PURPOSE, randomSalt, receiveMessage, receiveTypes, tusdDomain } from "@/lib/eip3009";

export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export function useServerConfig() {
  const [cfg, setCfg] = useState<{ relayer: Address | null; tracker: Address | null; assistant: Address | null }>();
  useEffect(() => {
    fetch("/api/config").then((r) => r.json()).then(setCfg).catch(() => setCfg({ relayer: null, tracker: null, assistant: null }));
  }, []);
  return cfg;
}

export function useAgreement(id?: bigint) {
  const q = useReadContract({
    address: OWNRIDE, abi: ownRideAbi, functionName: "getAgreement", args: id !== undefined ? [id] : undefined,
    query: { enabled: id !== undefined, refetchInterval: 4000 },
  });
  return { ...q, agreement: q.data as Agreement | undefined };
}

/** Agreement ids for the connected wallet, as owner ("agreementsOf") or driver ("agreementsFor"). */
export function useAgreements(role: "owner" | "driver") {
  const { address } = useAccount();
  const ids = useReadContract({
    address: OWNRIDE, abi: ownRideAbi, functionName: role === "owner" ? "agreementsOf" : "agreementsFor",
    args: address ? [address] : undefined, query: { enabled: !!address, refetchInterval: 5000 },
  });
  const list = (ids.data as bigint[] | undefined) ?? [];
  const rows = useReadContracts({
    contracts: list.map((id) => ({ address: OWNRIDE, abi: ownRideAbi, functionName: "getAgreement", args: [id] }) as const),
    query: { enabled: list.length > 0, refetchInterval: 5000 },
  });
  const agreements = list
    .map((id, i) => ({ id, a: rows.data?.[i]?.result as Agreement | undefined }))
    .filter((r): r is { id: bigint; a: Agreement } => !!r.a);
  return { address, agreements, isLoading: ids.isLoading || rows.isLoading, refetch: () => (ids.refetch(), rows.refetch()) };
}

/** Wallet transactions on the OwnRide contract, sent as legacy txs on Aevum. */
export function useOwnRideWrite() {
  const { writeContractAsync, isPending } = useWriteContract();
  const client = usePublicClient();
  async function write(functionName: string, args: readonly unknown[]) {
    const hash = await writeContractAsync({ address: OWNRIDE, abi: ownRideAbi, functionName: functionName as never, args: args as never, type: txType } as never);
    const receipt = await client!.waitForTransactionReceipt({ hash });
    return { hash, receipt };
  }
  return { write, isPending };
}

/** Driver signs an EIP-3009 authorization; the relayer submits it, so the driver never needs gas. */
export function useGasless() {
  const { address } = useAccount();
  const { signTypedDataAsync } = useSignTypedData();
  const client = usePublicClient();
  async function run(kind: "pay" | "fares", id: bigint, amount: bigint) {
    if (!address) throw new Error("Connect your wallet first");
    const salt = randomSalt();
    const nonce = (await client!.readContract({ address: OWNRIDE, abi: ownRideAbi, functionName: "authNonce", args: [id, PURPOSE[kind], salt] })) as `0x${string}`;
    const message = receiveMessage(address, OWNRIDE, amount, nonce);
    const signature = await signTypedDataAsync({ domain: tusdDomain, types: receiveTypes, primaryType: "ReceiveWithAuthorization", message });
    const res = await fetch("/api/relay", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind, id: String(id), from: address, amount: String(amount), validAfter: "0", validBefore: String(message.validBefore), salt, signature }),
    }).then((r) => r.json());
    if (res.error) throw new Error(res.error);
    return res as { hash: `0x${string}` };
  }
  return { run };
}

export function errText(e: unknown) {
  const m = e instanceof Error ? e.message : String(e);
  return m.split("\n")[0].replace(/^.*reverted with the following reason:\s*/i, "").slice(0, 160);
}
