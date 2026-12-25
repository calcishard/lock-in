"use client";

import { useState, useEffect } from "react";
import {
  MapPin,
  RotateCcw,
  Check,
  LocateFixed,
  Clock3,
  ShieldCheck,
  BookOpen,
  CircleCheck,
  CircleAlert,
} from "lucide-react";
import { inClass, newItem, clock, radius } from "../model";
import { validReading, inRange } from "../attendance";
import "./demo.css";

const slots = [
  { label: "Before", time: "09:20" },
  { label: "In class", time: "09:35" },
  { label: "After", time: "10:20" },
];
const course = {
  ...newItem("Class", 0, "2000-01-04"),
  time: "09:30",
  end: "10:20",
};
// Fictional origin. One degree of latitude spans pi * R / 180 metres.
const pin = { lat: 0, lon: 0 };
const now = Date.UTC(2000, 0, 4, 14, 35);

function Room({
  metres,
  saved,
  done,
}: {
  metres: number;
  saved: boolean;
  done: boolean;
}) {
  const x = 137 + metres * 2.45;
  return (
    <div className="ad-map" aria-hidden="true">
      <svg viewBox="0 0 400 252" width="100%" fill="none">
        <defs>
          <pattern
            id="ad-grid"
            width="17"
            height="17"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="2" cy="2" r="0.9" fill="#d9d9d9" />
          </pattern>
        </defs>
        <rect width="400" height="252" fill="url(#ad-grid)" />
        <g fill="#e8e8e8" stroke="#d5d5d5" strokeWidth="1">
          <path d="M-5 53H26V116H-5ZM-5 148H33V232H-5ZM62 -2H201V12H62Z" />
          <path d="M270 18H384V51H340V88H270ZM272 169H318V219H380V240H272Z" />
          <path d="M82 77H182V101H203V174H154V188H82Z" fill="white" />
        </g>
        <g stroke="#c4c4c4" strokeWidth="3" strokeLinecap="round">
          {[94, 104, 151, 161].map((y) => (
            <path key={y} d={"M99 " + y + "h28m16 0h24"} />
          ))}
        </g>
        <circle
          cx="137"
          cy="127"
          r="98"
          fill="#171717"
          fillOpacity=".045"
          stroke="#333"
          strokeDasharray={saved ? "5 4" : "2 6"}
        />
        <path d="M137 127H235" stroke="#7b7b7b" strokeDasharray="3 4" />
        <g fill="#151515" fontSize="14" fontWeight="600" textAnchor="middle">
          <text x="137" y="58">
            Room A
          </text>
          <text x="137" y="209" fontWeight="500">
            40 m radius
          </text>
        </g>
        {saved && (
          <g transform="translate(123 94)">
            <MapPin
              width="28"
              height="32"
              color="white"
              fill="#111"
              strokeWidth={1.5}
            />
          </g>
        )}
        <g
          className="ad-device"
          style={{ transform: "translate(" + x + "px,127px)" }}
        >
          <circle r="17" fill="#111" opacity=".12" />
          <circle r="10" stroke="white" strokeWidth="3" fill="#141414" />
          {done && <path d="M-4 0l3 3 5-6" stroke="white" strokeWidth="2" />}
        </g>
      </svg>
      <div className="ad-legend">
        <span>
          <i />
          Your device
        </span>
        <span>
          <MapPin size={15} />
          {saved ? "Saved pin" : "Pin not set"}
        </span>
      </div>
    </div>
  );
}

export default function AttendanceDemo() {
  const [saved, save] = useState(false),
    [done, finish] = useState<"" | "auto" | "manual">(""),
    [period, select] = useState(1),
    [metres, move] = useState(0),
    [accuracy, adjust] = useState(8),
    [auto, toggle] = useState(false),
    [next, advance] = useState(false),
    [visible, show] = useState(true);
  const day = next ? "2000-01-07" : "2000-01-04";
  const current = inClass({ ...course, date: day }, day, slots[period].time);
  const point = {
    lat: (metres * 180) / (6371000 * Math.PI),
    lon: 0,
    accuracy,
    at: now,
  };
  const fix = validReading(point, now),
    inside = inRange(point, pin);
  const eligible = current && fix && inside && !done;
  const waiting = eligible && saved && auto && visible;
  useEffect(() => {
    const changed = () => show(!document.hidden);
    changed();
    document.addEventListener("visibilitychange", changed);
    return () => document.removeEventListener("visibilitychange", changed);
  }, []);
  useEffect(() => {
    if (!waiting) return;
    const handle = setTimeout(() => {
      if (!document.hidden) finish("auto");
    }, 1600);
    return () => clearTimeout(handle);
  }, [waiting, metres, accuracy, next]);

  function reset() {
    save(false);
    finish("");
    select(1);
    move(0);
    adjust(8);
    toggle(false);
    advance(false);
  }
  function repeat() {
    advance(!next);
    finish("");
    select(1);
    move(58);
    adjust(8);
  }
  const blocked = !current || !fix || !inside;
  const message = done
    ? done === "auto"
      ? "Automatic check-in complete"
      : "Checked in"
    : !current
      ? period === 0
        ? "Check-in opens at 9:30 AM."
        : "Class ended at 10:20 AM."
      : !fix
        ? "GPS accuracy must be 40 m or better."
        : !inside
          ? "You’re outside the 40 m radius."
          : !saved
            ? "Save the room once."
            : waiting
              ? "Checking in automatically…"
              : "You’re in range.";
  const help = done
    ? "Attended · +15 XP in this demo only."
    : !current
      ? "Choose In class to reopen the practice window."
      : !fix
        ? "Move the GPS slider down to 40 m or less."
        : !inside
          ? "Move your device closer with the distance slider."
          : !saved
            ? "In a real class, stand inside the room and allow precise location."
            : waiting
              ? "Keep this page visible. The demo speeds up the wait."
              : "Tap below to attend, or try moving outside the circle.";
  return (
    <main className="ad">
      <header className="ad-top">
        <a href="/">
          <BookOpen size={19} />
          Lock In
        </a>
        <button className="text" onClick={reset}>
          <RotateCcw size={16} />
          Reset demo
        </button>
      </header>
      <div className="ad-heading">
        <h1>Attendance demo</h1>
        <p>Practice a check-in using a simulated clock and location.</p>
      </div>
      <div className="ad-layout">
        <section className="card ad-class">
          <header>
            <h2>Sample class</h2>
            <span className="ad-tag">
              {done ? "Attended" : current ? "In session" : "Closed"}
            </span>
          </header>
          <p>Lecture · Room A</p>
          <small>
            {next ? "Second visit" : "First visit"} · 9:30–10:20 AM · Toronto
          </small>
          <Room metres={metres} saved={saved} done={!!done} />
          <div className="ad-result" role="status" aria-live="polite">
            {done ? (
              <CircleCheck className="ad-win" size={22} />
            ) : blocked ? (
              <CircleAlert size={21} />
            ) : (
              <LocateFixed size={21} />
            )}
            <div>
              <strong>{message}</strong>
              <small>{help}</small>
            </div>
          </div>
          {done ? (
            <button className="primary ad-main" onClick={repeat}>
              Try another lecture
            </button>
          ) : current ? (
            <button
              className="primary ad-main"
              disabled={!eligible || waiting}
              onClick={() => {
                if (!eligible) return;
                if (!saved) {
                  save(true);
                  move(12);
                } else finish("manual");
              }}
            >
              {saved ? <Check size={18} /> : <MapPin size={17} />}
              {saved ? "Check location & attend" : "Save classroom location"}
            </button>
          ) : (
            <button className="ghost ad-main" onClick={() => select(1)}>
              Return to class time
            </button>
          )}
        </section>
        <section className="card ad-controls">
          <header>
            <h2>Try different conditions</h2>
          </header>
          <fieldset disabled={!!done}>
            <div className="ad-line">
              <span>
                <Clock3 size={16} />
                Class time
              </span>
              <strong>{clock(slots[period].time)}</strong>
            </div>
            <div className="ad-tabs">
              {slots.map((slot, index) => (
                <button
                  key={index}
                  aria-pressed={index === period}
                  onClick={() => select(index)}
                >
                  {slot.label}
                </button>
              ))}
            </div>
            <div className="ad-range">
              <label htmlFor="distance">
                Distance from pin <strong>{metres} m</strong>
              </label>
              <input
                type="range"
                id="distance"
                min={0}
                max={80}
                value={metres}
                disabled={!saved}
                onChange={(e) => move(+e.target.value)}
                aria-valuetext={metres + " metres"}
              />
              <small>
                {saved
                  ? "Up to 40 m away counts as in range."
                  : "Save the classroom first to move around."}
              </small>
            </div>
            <div className="ad-range">
              <label htmlFor="accuracy">
                GPS accuracy <strong>±{accuracy} m</strong>
              </label>
              <input
                id="accuracy"
                type="range"
                min={1}
                max={80}
                value={accuracy}
                onChange={(e) => adjust(+e.target.value)}
                aria-valuetext={"plus or minus " + accuracy + " metres"}
              />
              <small>Lower is better. Try a reading above 40 m.</small>
            </div>
            <div className="ad-auto">
              <label className="checkline">
                <input
                  type="checkbox"
                  checked={auto}
                  onChange={(e) => toggle(e.target.checked)}
                />
                Automatic check-in
              </label>
              <small>
                After saving the pin, stay in range with this page visible. This
                switch only affects the demo.
              </small>
            </div>
          </fieldset>
          {done && (
            <p className="ad-tip">
              Try another lecture to reuse your pin. You’ll start outside the
              room.
            </p>
          )}
        </section>
      </div>
      <footer>
        <ShieldCheck size={18} />
        <span>
          This demo never requests your GPS or saves attendance. Enable real
          automatic check-in under Settings in Lock In.
        </span>
      </footer>
    </main>
  );
}
