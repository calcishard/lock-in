import { owner, load, write, json, keep, secret } from "../../store";
import { inClass, locKey } from "../../model";
import { validReading, inRange } from "../../attendance";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  const id = await owner();
  if (!id || !req.headers.get("content-type")?.startsWith("application/json"))
    return json(null, 403);
  const { action, item, point, room } = (await req.json()) as any;
  const k = "rooms:" + id,
    rooms = (await secret(k)) || {};
  if (action === "forget") {
    if (room) delete rooms[room];
    await keep(k, room ? rooms : {});
    return json({ message: "Location removed." });
  }
  const { data, revision } = await load(id);
  const i = data.items.find((x) => x.id === item && x.type === "Class");
  if (!i || !inClass(i))
    return json(
      { message: "Check-in opens only during class in Toronto." },
      400,
    );
  if (!validReading(point, Date.now()))
    return json(
      {
        message:
          "A fresh fix within 40 m accuracy is needed. Enable precise location and retry.",
      },
      400,
    );
  const key = locKey(i);
  if (action === "pin" && !rooms[key]) {
    rooms[key] = { lat: point.lat, lon: point.lon };
    await keep(k, rooms);
    return json({
      message: "Room saved for this class series. You can now check in.",
    });
  }
  if (!rooms[key] || action !== "attend")
    return json({ message: "Save this room first." }, 400);
  if (!inRange(point, rooms[key]))
    return json({ message: "Outside the 40 m room radius." }, 403);
  if (i.status === "Attended") return json({ message: "Already checked in." });
  i.status = "Attended";
  i.checkedAt = new Date().toISOString();
  return (await write(id, revision, data))
    ? json({ message: "Checked in · +15 XP" })
    : json({ message: "Your schedule changed. Refresh and try again." }, 409);
}
