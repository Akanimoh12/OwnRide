"use client";

import { useAccount, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { Wallet } from "lucide-react";
import { chain } from "@/lib/chain";
import { short } from "@/lib/format";

export function ConnectButton() {
  const { address, chainId, isConnected } = useAccount();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain } = useSwitchChain();

  if (!isConnected)
    return (
      <button type="button" onClick={() => connect({ connector: connectors[0] })} disabled={isPending}
        className="inline-flex min-h-12 items-center gap-2 rounded-full bg-ink px-5 font-semibold text-ground">
        <Wallet size={18} aria-hidden /> {isPending ? "Connecting…" : "Connect wallet"}
      </button>
    );
  if (chainId !== chain.id)
    return (
      <button type="button" onClick={() => switchChain({ chainId: chain.id })} className="min-h-12 rounded-full bg-accent px-5 font-semibold text-ink">
        Switch to {chain.name}
      </button>
    );
  return (
    <button type="button" onClick={() => disconnect()} title="Disconnect"
      className="inline-flex min-h-12 items-center gap-2 rounded-full border border-line bg-card px-5 font-semibold">
      <span className="h-2.5 w-2.5 rounded-full bg-ok" aria-hidden /> {short(address)}
    </button>
  );
}
