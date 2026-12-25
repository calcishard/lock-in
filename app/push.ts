import { secret, keep } from "./store";
import { buildPushPayload } from "@block65/webcrypto-web-push";
import { isWork, add, todayISO, type Data } from "./model";
export async function keys(id: string, origin?: string) {
  const k = "key:" + id;
  let pair = await secret(k);
  if (!pair) {
    if (!origin) throw Error("Enable notifications on this Site first.");
    const p = (await crypto.subtle.generateKey(
      { name: "ECDSA", namedCurve: "P-256" },
      true,
      ["sign", "verify"],
    )) as CryptoKeyPair;
    const priv = await crypto.subtle.exportKey("jwk", p.privateKey);
    pair = {
      publicKey: Buffer.from(
        await crypto.subtle.exportKey("raw", p.publicKey),
      ).toString("base64url"),
      privateKey: priv.d,
      subject: origin,
    };
    await keep(k, pair);
  }
  return pair;
}
export async function send(id: string, msg: string) {
  const subs: any[] = (await secret("push:" + id)) || [];
  if (!subs.length) return 0;
  const pair = await keys(id);
  let sent = 0;
  for (const s of subs) {
    try {
      const url = new URL(s.endpoint);
      if (
        url.protocol !== "https:" ||
        url.port ||
        !/^(?:fcm\.googleapis\.com|(?:[\w-]+\.)*push\.apple\.com|(?:[\w-]+\.)*push\.services\.mozilla\.com|(?:[\w-]+\.)*notify\.windows\.com)$/.test(
          url.hostname,
        )
      )
        continue;
      const payload = await buildPushPayload(
        { data: msg, options: { ttl: 3600 } },
        s,
        pair,
      );
      const result = await fetch(s.endpoint, {
        ...payload,
        redirect: "error",
      } as RequestInit);
      if (result.ok) sent++;
    } catch {}
  }
  return sent;
}
export async function digest(id: string, data: Data) {
  const date = todayISO(),
    k = "digest:" + id;
  if ((await secret(k)) === date) return "Already sent";
  const n = data.items.filter(
    (i) =>
      isWork(i.type) &&
      i.date >= date &&
      i.date <= add(date, 1) &&
      i.status !== "Completed",
  ).length;
  const classes = data.items.filter(
    (i) => i.date === date && i.type === "Class",
  ).length;
  const sent = await send(
    id,
    "Today: " +
      classes +
      " classes. " +
      n +
      " deadlines or tests through tomorrow. Open your study plan.",
  );
  if (sent) await keep(k, date);
  return sent + " devices reached";
}
