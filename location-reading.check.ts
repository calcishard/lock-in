import assert from "node:assert/strict";
import { waitForReading, accuracyLabel } from "./app/location-reading";
const page = Object.assign(new EventTarget(), { hidden: false });
Object.defineProperty(globalThis, "document", {
  value: page,
  configurable: true,
});
function start() {
  const controller = new AbortController();
  const values: number[] = [];
  let cleared = 0;
  let send!: (accuracy: number, age?: number) => void;
  let error!: (code: number) => void;
  const gps: Geolocation = {
    watchPosition(success, failure, options) {
      assert.equal(options?.enableHighAccuracy, true);
      send = (accuracy, age = 0) =>
        success({
          timestamp: Date.now() - age,
          coords: { latitude: 0, longitude: 0, accuracy },
        } as GeolocationPosition);
      error = (code) => failure?.({ code } as GeolocationPositionError);
      return 3;
    },
    clearWatch(id) {
      assert.equal(id, 3);
      cleared++;
    },
    getCurrentPosition() {
      throw Error("unexpected one-shot location");
    },
  };
  const result = waitForReading(controller.signal, (n) => values.push(n), gps);
  return {
    result,
    send,
    error,
    values,
    controller,
    stopped: () => assert.equal(cleared, 1),
  };
}
async function run() {
  let r = start();
  r.send(95);
  r.send(105);
  r.send(55);
  r.send(40);
  r.send(9);
  assert.equal((await r.result).accuracy, 40);
  assert.deepEqual(r.values, [95, 55, 40]);
  r.stopped();
  assert.equal(accuracyLabel(40.01), "±40.1 m");
  r = start();
  r.send(41);
  r.error(3);
  await assert.rejects(r.result, /Still above 40/);
  r.stopped();
  r = start();
  r.send(8, 61000);
  r.error(3);
  await assert.rejects(r.result, /old location/);
  r.stopped();
  r = start();
  r.error(1);
  await assert.rejects(r.result, /blocked/);
  r.stopped();
  r = start();
  r.controller.abort();
  await assert.rejects(r.result, /stopped/);
  r.stopped();
  r = start();
  page.hidden = true;
  page.dispatchEvent(new Event("visibilitychange"));
  await assert.rejects(r.result, /stopped/);
  r.stopped();
  console.log("Location recovery and cleanup passed");
}
run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
