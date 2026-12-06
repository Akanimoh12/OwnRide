import { assistant, ipOf, json, limited, readAgreement, revertReason, send } from "@/lib/server";

export const dynamic = "force-dynamic";

type Lang = "en" | "pg";
const say = {
  granted: { en: (h: string) => `Done. I added ${h} to your grace time. That's on the record, and your owner can see it.`, pg: (h: string) => `E don do. I don add ${h} for your grace time. E dey record, your oga go see am.` },
  limit: { en: "You've used all the extensions your owner allows this month. Paying part now still counts toward the next instalment.", pg: "You don use all the extension wey your oga allow for this month. If you pay small now, e still go count." },
  none: { en: "Your owner hasn't allowed extensions on this agreement. You can still pay part now and the rest later.", pg: "Your oga never allow extension for this agreement. You fit still pay small now, the rest later." },
  info: { en: (l: number) => `You can ask me for more time if money is short. You have ${l} extension${l === 1 ? "" : "s"} left this month.`, pg: (l: number) => `If money short, you fit ask me for more time. ${l} extension still remain for this month.` },
};

const wantsTime = (m: string) => /more time|extend|extension|short|late|tomorrow|grace|small time|no money|money short/i.test(m);

/**
 * The assistant can only do what the owner pre-approved on-chain: grant a bounded extension.
 * The contract enforces the limit, so a confused or prompt-injected assistant cannot exceed it.
 */
export async function POST(req: Request) {
  if (!assistant) return json({ error: "Assistant key not configured" }, 503);
  if (limited(ipOf(req), 10)) return json({ error: "Too many requests" }, 429);
  const { id, message = "", lang = "en" } = (await req.json()) as { id: string; message?: string; lang?: Lang };
  const a = await readAgreement(BigInt(id));
  const windowOver = Date.now() / 1000 >= Number(a.extWindow) + 30 * 86400;
  const left = a.terms.maxExtensions - (windowOver ? 0 : a.extUsed);
  const unit = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const hours = a.terms.extension >= 3600 ? unit(Math.round(a.terms.extension / 3600), "hour") : unit(Math.round(a.terms.extension / 60), "minute");

  if (!wantsTime(message)) return json({ reply: say.info[lang](Math.max(0, left)) });
  if (a.terms.maxExtensions === 0) return json({ reply: say.none[lang] });
  if (left <= 0 || a.assistant.toLowerCase() !== assistant.address.toLowerCase()) return json({ reply: say.limit[lang] });
  try {
    const res = await send(assistant, "extend", [BigInt(id)]);
    return json({ reply: say.granted[lang](hours), ...res });
  } catch (e) {
    const reason = revertReason(e);
    return json({ reply: reason === "ExtensionLimit" ? say.limit[lang] : reason });
  }
}
