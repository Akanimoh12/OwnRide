import { createConfig, http, injected } from "wagmi";
import { chain, rpcUrl } from "./chain";

export const wagmiConfig = createConfig({
  chains: [chain],
  connectors: [injected()],
  transports: { [chain.id]: http(rpcUrl) } as Record<typeof chain.id, ReturnType<typeof http>>,
  ssr: true,
});
