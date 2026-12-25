import { getChatGPTUser } from "./chatgpt-auth";
import { getDb } from "@/db";
import { semester, privateState } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { empty, type Data } from "./model";
export const owner = async () =>
  (await getChatGPTUser())?.userId ||
  (process.env.NODE_ENV === "development" ? "local-preview" : null);
export function json(value: unknown, status = 200) {
  return Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
export async function secret(id: string) {
  const [r] = await getDb()
    .select()
    .from(privateState)
    .where(eq(privateState.id, id));
  return r ? JSON.parse(r.value) : null;
}
export async function keep(id: string, data: unknown) {
  const value = JSON.stringify(data);
  await getDb()
    .insert(privateState)
    .values({ id, value })
    .onConflictDoUpdate({ target: privateState.id, set: { value } });
}
export async function load(id: string) {
  const [row] = await getDb()
    .select()
    .from(semester)
    .where(eq(semester.owner, id));
  const data: Data = row ? JSON.parse(row.payload) : structuredClone(empty);
  const places = (await secret("rooms:" + id)) || {};
  data.rooms = Object.keys(places);
  return { data, revision: row?.revision || 0 };
}
export async function write(id: string, revision: number, data: Data) {
  const payload = JSON.stringify({ ...data, rooms: undefined });
  if (new TextEncoder().encode(payload).length > 1900000)
    throw Error("Storage limit reached");
  const db = getDb(),
    values = { payload, revision: revision + 1 };
  const changed =
    revision === 0
      ? await db
          .insert(semester)
          .values({ ...values, owner: id })
          .onConflictDoNothing()
          .returning({ revision: semester.revision })
      : await db
          .update(semester)
          .set(values)
          .where(and(eq(semester.owner, id), eq(semester.revision, revision)))
          .returning({ revision: semester.revision });
  return changed[0];
}
