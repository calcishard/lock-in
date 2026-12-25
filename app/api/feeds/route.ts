import { owner, json } from "../../store";
import { active, refresh, refreshAll, describe, disconnect } from "../../feeds";
export const dynamic = "force-dynamic";
export async function GET() {
  const id = await owner();
  return id ? json(describe(await active(id))) : json(null, 401);
}
export async function POST(req: Request) {
  const id = await owner();
  if (!id || !req.headers.get("content-type")?.startsWith("application/json"))
    return json(null, 403);
  const { source, action, url } = (await req.json()) as any;
  if (action === "refreshAll") return json(await refreshAll(id));
  if (!["Avenue", "Mosaic"].includes(source)) return json(null, 400);
  try {
    if (action === "remove") return json(await disconnect(id, source));
    const result = await refresh(id, source, url, true);
    if (!result) throw Error();
    return json({ result, links: describe(await active(id)) });
  } catch {
    return json(
      {
        message:
          "Could not open a calendar. Check the subscription link or import a calendar file instead.",
      },
      400,
    );
  }
}
