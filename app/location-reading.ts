import { validReading } from "./attendance";
import { radius } from "./model";
export type Reading = {
  lat: number;
  lon: number;
  accuracy: number;
  at: number;
};
export const accuracyLabel = (value: number) =>
  "±" + (Math.ceil(value * 10) / 10).toLocaleString("en-CA") + " m";

// The reading stays on this device until it passes the same checks as the server.
export function waitForReading(
  signal: AbortSignal,
  report: (value: number) => void,
  geo: Geolocation | undefined = navigator.geolocation,
) {
  return new Promise<Reading>((resolve, reject) => {
    if (!geo) {
      reject(
        new Error(
          "Location is unavailable. Open Lock In in a browser with location access.",
        ),
      );
      return;
    }
    let handle: number | undefined,
      ended = false,
      best = Infinity,
      stale = false;
    const stop = () => {
      ended = true;
      clearTimeout(timeout);
      if (handle !== undefined) geo.clearWatch(handle);
      signal.removeEventListener("abort", cancel);
      document.removeEventListener("visibilitychange", visibility);
    };
    function fail(text: string) {
      if (ended) return;
      stop();
      reject(new Error(text));
    }
    function cancel() {
      fail("Location check stopped. Tap again to retry.");
    }
    function visibility() {
      if (document.hidden) cancel();
    }
    function finish() {
      if (best !== Infinity)
        fail(
          "Still above " +
            radius +
            " m. Turn on Precise Location, keep Wi-Fi on and retry near a window inside the room.",
        );
      else if (stale)
        fail(
          "Your device returned an old location. Keep this tab open and try again.",
        );
      else
        fail(
          "No location reading arrived. Check Location Services and your browser’s site permission, then retry.",
        );
    }
    const timeout = setTimeout(finish, 20000);
    if (signal.aborted || document.hidden) {
      cancel();
      return;
    }
    signal.addEventListener("abort", cancel, { once: true });
    document.addEventListener("visibilitychange", visibility);
    try {
      handle = geo.watchPosition(
        (pos) => {
          if (ended) return;
          if (document.hidden || signal.aborted) {
            cancel();
            return;
          }
          const fix = {
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            at: pos.timestamp,
          };
          const now = Date.now();
          if (!Number.isFinite(fix.at) || Math.abs(now - fix.at) > 60000) {
            stale = true;
            return;
          }
          if (
            !Number.isFinite(fix.lat) ||
            !Number.isFinite(fix.lon) ||
            Math.abs(fix.lat) > 90 ||
            Math.abs(fix.lon) > 180 ||
            !Number.isFinite(fix.accuracy) ||
            fix.accuracy < 0
          )
            return;
          if (fix.accuracy < best) {
            best = fix.accuracy;
            report(best);
          }
          if (validReading(fix, now)) {
            stop();
            resolve(fix);
          }
        },
        (err) => {
          if (ended) return;
          if (err.code === 1)
            fail(
              "Location access is blocked. Allow location for this site and browser, then retry.",
            );
          else if (err.code === 3) finish();
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 },
      );
      if (ended) geo.clearWatch(handle);
    } catch {
      fail("Couldn’t start location services. Check your browser permissions.");
    }
  });
}
