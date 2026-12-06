import type { Address } from "viem";
import deployments from "@/deployments.json";
import { chain } from "./chain";

type Deployment = { ownRide: Address; token: Address; deployBlock: number; identityRegistry: Address };
const d = (deployments as Record<string, Deployment>)[String(chain.id)];

export const OWNRIDE = (process.env.NEXT_PUBLIC_OWNRIDE_ADDRESS || d?.ownRide) as Address;
export const TUSD8 = (process.env.NEXT_PUBLIC_TUSD8_ADDRESS || d?.token || "0x456569838f1d43009A91ebA4263147Afd7233483") as Address;
export const DEPLOY_BLOCK = BigInt(process.env.NEXT_PUBLIC_DEPLOY_BLOCK || d?.deployBlock || 0);
export const TOKEN_DECIMALS = 6;
/** tUSD8 EIP-712 domain (USDC-style). */
export const TUSD8_DOMAIN = { name: "tUSD8", version: "2", chainId: chain.id, verifyingContract: TUSD8 } as const;
export const OWNRIDE_DOMAIN = { name: "OwnRide", version: "1", chainId: chain.id, verifyingContract: OWNRIDE } as const;
