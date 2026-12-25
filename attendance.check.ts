import assert from "node:assert/strict";
import { inRange, validReading } from "./app/attendance";
import { newItem, inClass, locKey } from "./app/model";
const lecture = {
  ...newItem("Class", 0, "2030-10-08"),
  time: "09:30",
  end: "10:20",
  room: "Room A",
  group: "lecture",
};
const second = { ...lecture, date: "2030-10-15" };
assert.equal(locKey(lecture), locKey(second));
for (const [at, accepted] of [
  ["09:29", false],
  ["09:30", true],
  ["10:19", true],
  ["10:20", false],
] as const)
  assert.equal(inClass(lecture, lecture.date, at), accepted);
assert(!inClass(lecture, "2030-10-09", "09:31"));
const point = { lat: 0, lon: 0, accuracy: 40, at: 100000 };
assert(validReading(point, 160000));
assert(!validReading(point, 160001));
assert(!validReading({ ...point, accuracy: 41 }, 100000));
assert(!validReading({ ...point, lat: Infinity }, 100000));
assert(!validReading(null, 100000));
for (const m of [0, 12, 39, 40, 41, 58, 80])
  assert.equal(
    inRange({ ...point, lat: (m * 180) / (6371000 * Math.PI) }, point),
    m <= 40,
  );
console.log("Attendance checks passed");
