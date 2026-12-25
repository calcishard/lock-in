import { distance, radius, type Point } from "./model";
type Reading = Point & { accuracy: number; at: number };

export function validReading(point: Reading | null, now: number) {
  return (
    !!point &&
    [point.lat, point.lon, point.accuracy, point.at].every(Number.isFinite) &&
    Math.abs(point.lat) <= 90 &&
    Math.abs(point.lon) <= 180 &&
    point.accuracy >= 0 &&
    point.accuracy <= radius &&
    Math.abs(now - point.at) <= 60000
  );
}
export function inRange(point: Point, pin: Point) {
  return distance(point, pin) <= radius;
}
