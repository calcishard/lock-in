import { profileSchema } from "../../profile";
import { owner, load, write, json } from "../../store";
import { locKey, type Data } from "../../model";
export const dynamic = "force-dynamic";
export async function GET() {
  const id = await owner();
  return id ? json(await load(id)) : json(null, 401);
}
export async function PUT(req: Request) {
  const id = await owner();
  if (!id) return json(null, 401);
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return json(null, 415);
  const { data, revision } = (await req.json()) as {
    data: Data;
    revision: number;
  };
  if (
    !Number.isSafeInteger(revision) ||
    revision < 0 ||
    !Array.isArray(data?.items) ||
    !data.logs ||
    !data.times
  )
    return json(null, 400);
  const checked = profileSchema.safeParse(data.profile);
  if (
    !checked.success ||
    !Array.isArray(data.times) ||
    data.times.length !== checked.data.courses.length ||
    data.items.some((i) => !Number.isInteger(i.c) || !checked.data.courses[i.c])
  )
    return json(null, 400);
  data.profile = checked.data;
  const old = await load(id);
  if (
    old.data.profile.courses.some(
      (x, i) => data.profile.courses[i]?.code !== x.code,
    )
  )
    return json(null, 409);
  if (old.revision !== revision) return json(null, 409);
  const byId = new Map(old.data.items.map((i) => [i.id, i]));
  for (const i of data.items) {
    if (i.type === "Class") {
      const saved = byId.get(i.id);
      if (
        i.status === "Attended" &&
        (!saved ||
          saved.status !== "Attended" ||
          locKey(saved) !== locKey(i) ||
          saved.date !== i.date ||
          saved.time !== i.time ||
          saved.end !== i.end)
      )
        return json(null, 403);
      i.checkedAt = saved?.checkedAt;
    }
  }
  const result = await write(id, revision, data);
  return result ? json(result) : json(null, 409);
}
