import { keep, secret, load, write } from "./store";
import { parseCalendar, merge } from "./imports";
import { todayISO } from "./model";
export type Feed = "Avenue" | "Mosaic";
type Link = { url: string; checked: number; count: number };
type Subscriptions = Partial<Record<Feed, Link>>;
export async function active(id: string): Promise<Subscriptions> {
  return (await secret("feeds:" + id)) || {};
}
export function describe(subs: Subscriptions) {
  return Object.entries(subs).map(([source, v]) => ({
    source,
    count: v.count,
    checked: v.checked,
  }));
}
export async function disconnect(id: string, source: Feed) {
  const feeds = await active(id);
  delete feeds[source];
  await keep("feeds:" + id, feeds);
  return describe(feeds);
}
export async function refresh(
  id: string,
  source: Feed,
  url?: string,
  force = false,
) {
  const feeds = await active(id);
  const prev = feeds[source];
  if (!url && !prev) return null;
  if (!url && !force && prev && Date.now() - prev.checked < 3600000)
    return null;
  const link = new URL(
    (url || prev!.url).trim().replace(/^webcal:/i, "https:"),
  );
  const valid =
    source === "Avenue"
      ? ["avenue.cllmcmaster.ca", "avenue.mcmaster.ca"].includes(
          link.hostname,
        ) && /calendar/i.test(link.pathname)
      : [
          "outlook.office365.com",
          "outlook.office.com",
          "outlook.live.com",
          "timetabletooutlook.mcmaster.ca",
        ].includes(link.hostname) && /\.ics$/i.test(link.pathname);
  if (
    !valid ||
    link.protocol !== "https:" ||
    link.username ||
    link.password ||
    link.port
  )
    throw Error();
  const res = await fetch(link.href, {
    redirect: "error",
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok || Number(res.headers.get("content-length")) > 3500000)
    throw Error();
  let raw = "";
  const stream = res.body?.getReader(),
    dec = new TextDecoder();
  if (!stream) throw Error();
  while (true) {
    const { done, value } = await stream.read();
    if (done) break;
    raw += dec.decode(value, { stream: true });
    if (raw.length > 3500000) {
      await stream.cancel();
      throw Error();
    }
  }
  if (!raw.includes("BEGIN:VCALENDAR")) throw Error();
  const { data, revision } = await load(id);
  const input = (await parseCalendar(raw, source, -2, data.profile))
    .filter((x) => x.date >= todayISO())
    .map((i) => ({
      ...i,
      notes: "",
      url: "",
      external: i.external ? source + "|" + i.external : undefined,
    }));
  const result = merge(data, input);
  if (result.added || result.updated) {
    result.data.sync = new Date().toISOString();
    if (!(await write(id, revision, result.data))) throw Error();
  }
  feeds[source] = { url: link.href, checked: Date.now(), count: input.length };
  await keep("feeds:" + id, feeds);
  return {
    source,
    count: input.length,
    added: result.added,
    updated: result.updated,
  };
}
export async function refreshAll(id: string) {
  const out = [];
  for (const source of ["Avenue", "Mosaic"] as const) {
    try {
      const r = await refresh(id, source);
      if (r) out.push(r);
    } catch {
      out.push({
        source,
        error:
          "Calendar unavailable. Verify the subscription in Import & sync.",
      });
    }
  }
  return out;
}
