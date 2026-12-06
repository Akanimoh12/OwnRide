import { toHex, type Address } from "viem";
import { TUSD8_DOMAIN } from "./config";

export const receiveTypes = {
  ReceiveWithAuthorization: [
    { name: "from", type: "address" }, { name: "to", type: "address" }, { name: "value", type: "uint256" },
    { name: "validAfter", type: "uint256" }, { name: "validBefore", type: "uint256" }, { name: "nonce", type: "bytes32" },
  ],
} as const;

export const trackerTypes = { TrackerPay: [{ name: "id", type: "uint256" }, { name: "slot", type: "uint64" }] } as const;

export const PURPOSE = { pay: 1, fares: 2 } as const;

export function randomSalt() {
  return toHex(crypto.getRandomValues(new Uint8Array(32)));
}

export function receiveMessage(from: Address, to: Address, value: bigint, nonce: `0x${string}`) {
  const now = Math.floor(Date.now() / 1000);
  return { from, to, value, validAfter: 0n, validBefore: BigInt(now + 3600), nonce };
}

export const tusdDomain = TUSD8_DOMAIN;
