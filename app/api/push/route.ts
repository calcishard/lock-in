import { owner, json, secret, keep } from "../../store";
import { keys, send } from "../../push";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const id = await owner();
  return id
    ? json({ key: (await keys(id, new URL(req.url).origin)).publicKey })
    : json(null, 403);
}
export async function POST(req: Request) {
  const id = await owner();
  if (!id || !req.headers.get("content-type")?.startsWith("application/json"))
    return json(null, 403);
  const { sub, remove, test } = (await req.json()) as any;
  if (test)
    return json({
      sent: await send(id, "Push is working. Your next small win is waiting."),
    });
  if (!sub?.endpoint || !sub.keys || JSON.stringify(sub).length > 5000)
    return json(null, 400);
  const k = "push:" + id;
  const rest = ((await secret(k)) || []).filter(
    (s: any) => s.endpoint !== sub.endpoint,
  );
  if (!remove) rest.push(sub);
  await keep(k, rest.slice(-10));
  return json({ ok: true });
}
