"use client";
import { useRef, useEffect, useState } from "react";
import { accuracyLabel, waitForReading } from "./location-reading";
import { radius } from "./model";

export function useLocationReading(scope: string | undefined) {
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [scanning, scan] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => {
    setAccuracy(null);
    return () => {
      active.current?.abort();
    };
  }, [scope]);
  async function measure() {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setAccuracy(null);
    scan(true);
    try {
      return await waitForReading(controller.signal, setAccuracy);
    } finally {
      if (controller === active.current) {
        active.current = null;
        scan(false);
      }
    }
  }
  const display =
    accuracy !== null || scanning ? (
      <div className="fix-meter">
        <div>
          <strong>
            {accuracy === null
              ? "Waiting for location…"
              : "Best accuracy " + accuracyLabel(accuracy)}
          </strong>
          <small>
            {accuracy === null
              ? "Up to 20 seconds"
              : accuracy <= radius
                ? "Meets the 40 m accuracy requirement"
                : scanning
                  ? "Waiting for 40 m or better…"
                  : "Needs 40 m or better"}
          </small>
        </div>
        {scanning && (
          <button
            className="ghost"
            type="button"
            onClick={() => active.current?.abort()}
          >
            Stop
          </button>
        )}
      </div>
    ) : null;
  return { measure, display, scanning };
}

export function AccuracyTest() {
  const { measure, display, scanning } = useLocationReading("settings");
  const [message, set] = useState("");
  async function test() {
    set("");
    try {
      await measure();
      set(
        "Accuracy passed. Class time and distance from your pin are checked separately.",
      );
    } catch (e) {
      set((e as Error).message);
    }
  }
  return (
    <div className="fix-test">
      <button
        className="ghost"
        type="button"
        onClick={test}
        disabled={scanning}
      >
        Test location accuracy
      </button>
      <small>
        Checks this device for up to 20 seconds. No pin, coordinates or
        attendance are saved or sent to Lock In.
      </small>
      {display}
      <p role="status">{message}</p>
    </div>
  );
}
