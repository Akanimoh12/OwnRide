import { assistant, json, relayer, tracker } from "@/lib/server";

export const dynamic = "force-dynamic";

/** Public addresses of the server keys, used to pre-fill new agreements. */
export function GET() {
  return json({ relayer: relayer?.address ?? null, tracker: tracker?.address ?? null, assistant: assistant?.address ?? null });
}
