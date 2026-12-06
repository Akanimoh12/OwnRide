import { defineChain } from "viem";
import { foundry } from "viem/chains";

export const aevum = defineChain({
  id: 44005,
  name: "QDay Aevum Testnet",
  nativeCurrency: { name: "tQDAY", symbol: "tQDAY", decimals: 18 },
  rpcUrls: { default: { http: ["https://rpc-test.qday.info"], webSocket: ["wss://rpc-test.qday.info"] } },
  blockExplorers: { default: { name: "Aevum Explorer", url: "https://explorer-test.qday.info" } },
  testnet: true,
});

export const local = { ...foundry, name: "Local (anvil)" } as const;

const wanted = Number(process.env.NEXT_PUBLIC_CHAIN_ID ?? aevum.id);
export const chain = wanted === local.id ? local : aevum;
export const rpcUrl = process.env.NEXT_PUBLIC_RPC_URL || chain.rpcUrls.default.http[0];
/** Aevum tooling sends legacy (type 0) transactions. */
export const txType = chain.id === aevum.id ? ("legacy" as const) : undefined;

export function explorerTx(hash: string) {
  return chain.id === aevum.id ? `${aevum.blockExplorers.default.url}/tx/${hash}` : undefined;
}
export function explorerAddress(addr: string) {
  return chain.id === aevum.id ? `${aevum.blockExplorers.default.url}/address/${addr}` : undefined;
}
