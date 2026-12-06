// Copies ../deployments/<chainId>.json into src/deployments.json so the app (and Vercel) can read it.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
const dir = new URL("../../deployments/", import.meta.url);
const all = {};
for (const f of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
  const d = JSON.parse(readFileSync(new URL(f, dir)));
  all[d.chainId] = d;
}
writeFileSync(new URL("../src/deployments.json", import.meta.url), JSON.stringify(all, null, 2) + "\n");
console.log("deployments.json updated for chains:", Object.keys(all).join(", "));
