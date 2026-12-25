"use client";
import { codes, defaultTimes, skipped } from "./profile";
import { Setup } from "./setup";

import { listenForMenuSwipe } from "./menu-swipe";
import {
  Wins,
  Grades,
  Practice,
  CheckIn,
  Privacy,
  Importer,
  ChildsPanel,
  Feeds,
} from "./extras";
import { slots, stats, torontoTime } from "./model";
import {
  Calculator,
  Minimize2,
  Maximize2,
  ShieldCheck,
  Import,
  CalendarRange,
  Brain,
} from "lucide-react";
const pages = ["Grades", "Practice", "Import & sync", "Settings", "Timetable"];
const symbols = [Calculator, Brain, Import, Settings2, CalendarRange];
import React, { useEffect, useState, useRef } from "react";
import {
  LayoutDashboard,
  CalendarDays,
  CalendarCheck,
  ChartNoAxesColumn,
  GraduationCap,
  SquareTerminal,
  CodeXml,
  Network,
  MessagesSquare,
  Plus,
  Play,
  Pause,
  X,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Check,
  ExternalLink,
  Settings2,
  NotebookText,
  Menu,
  BookOpen,
  ClipboardCheck,
  School,
  BookOpenCheck,
  FileText,
  Link2,
  ListChecks,
  Trash2,
  CalendarClock,
  Monitor,
  Layers,
  StopCircle,
  Pencil,
  RefreshCw,
  Timer,
  CheckCircle2,
} from "lucide-react";
import {
  links,
  registrar,
  types,
  isExam,
  isWork,
  statuses,
  empty,
  key,
  study,
  todayISO,
  fmt,
  add,
  days,
  weekStart,
  duration,
  clock,
  sortDates,
  newItem,
  plan,
  type Item,
  type Data,
  type Study,
} from "./model";
const icons = [SquareTerminal, CodeXml, Network, MessagesSquare];
const nav = ["Overview", "Daily planner", "Exam plan", "Progress"];
const navIcons = [
  LayoutDashboard,
  CalendarDays,
  GraduationCap,
  ChartNoAxesColumn,
];
const linkIcons = [BookOpen, Layers, FileText, Monitor];
const ds = {
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
} as const;
const uid = () => crypto.randomUUID();
const safe = (v: string) => (/^https?:\/\//i.test(v) ? v : "");
function CourseIcon({ c }: { c: number }) {
  const I = icons[c % icons.length];
  return (
    <span className={"course-icon c" + (c % icons.length)}>
      <I size={21} />
    </span>
  );
}
function Button({
  children,
  onClick,
  kind = "",
  title,
  disabled = false,
}: {
  children: React.ReactNode;
  onClick: () => void;
  kind?: string;
  title?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={kind}
      title={title}
      aria-label={title}
    >
      {children}
    </button>
  );
}
function Meter({ value, max }: { value: number; max: number }) {
  return (
    <div className="meter">
      <div
        style={{ width: Math.min(100, (value / Math.max(1, max)) * 100) + "%" }}
      />
    </div>
  );
}
function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="inside">
        <header>
          <h2>{title}</h2>
          <Button title="Close" onClick={close} kind="icon">
            <X />
          </Button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
function usePlanner() {
  const [data, set] = useState<Data>(empty),
    [state, status] = useState("loading");
  const rev = useRef(0),
    pending = useRef<Data | null>(null),
    busy = useRef(false);
  async function read() {
    if (busy.current || pending.current) return;
    const original = rev.current;
    try {
      const res = await fetch("/api/semester", { cache: "no-store" });
      if (!res.ok) throw Error();
      const o = (await res.json()) as { revision: number; data?: Data };
      if (
        !busy.current &&
        !pending.current &&
        original === rev.current &&
        original <= o.revision
      ) {
        rev.current = o.revision;
        set(o.data || empty);
        status("ready");
      }
    } catch {
      if (!pending.current && !busy.current) status("offline");
    }
  }
  useEffect(() => {
    read();
    const warn = (e: BeforeUnloadEvent) => {
      if (pending.current || busy.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("beforeunload", warn);
    window.addEventListener("focus", read);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("focus", read);
    };
  }, []);
  async function flush() {
    if (busy.current || !pending.current) return;
    busy.current = true;
    status("saving");
    while (pending.current) {
      const value: Data = pending.current;
      pending.current = null;
      try {
        const res = await fetch("/api/semester", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ revision: rev.current, data: value }),
        });
        if (!res.ok) {
          pending.current = pending.current || value;
          status(res.status === 409 ? "conflict" : "error");
          busy.current = false;
          return;
        }
        rev.current = ((await res.json()) as { revision: number }).revision;
      } catch {
        pending.current = pending.current || value;
        status("error");
        busy.current = false;
        return;
      }
    }
    busy.current = false;
    status("ready");
  }
  function save(data: Data) {
    pending.current = data;
    set(data);
    flush();
  }
  return {
    data,
    state,
    save,
    flush,
    read,
    reload: () => {
      pending.current = null;
      read();
    },
  };
}
type Active = { day: string; c: number; start: number; elapsed: number };
function seconds(a: Active) {
  return Math.floor((a.elapsed + (a.start ? Date.now() - a.start : 0)) / 1000);
}
function Running({
  courses,
  goal,
  a,
  toggle,
  stop,
}: {
  courses: string[];
  goal: number;
  a: Active;
  toggle: () => void;
  stop: () => void;
}) {
  const [mini, minimize] = useState(false);
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const n = Math.max(0, seconds(a));
  const display =
    String(Math.floor(n / 60)).padStart(2, "0") +
    ":" +
    String(n % 60).padStart(2, "0");
  if (!mini)
    return (
      <div className="focusMode" role="dialog" aria-label="Study timer">
        <div className="focusHead">
          <strong>Lock In</strong>
          <Button kind="ghost" onClick={() => minimize(true)}>
            <Minimize2 size={17} />
            Minimize
          </Button>
        </div>
        <div className="dial">
          <svg viewBox="0 0 300 300" aria-hidden="true">
            <circle cx="150" cy="150" r="143" stroke="#363636" fill="none" />
            <circle
              cx="150"
              cy="150"
              r="143"
              pathLength={goal * 60}
              fill="none"
              stroke="white"
              strokeDasharray={goal * 60}
              strokeLinecap="round"
              strokeDashoffset={goal * 60 - Math.min(n, goal * 60)}
            />
          </svg>
          <strong>{courses[a.c]}</strong>
          <div>{display}</div>
          <span>
            {!a.start
              ? "Paused"
              : n >= goal * 60
                ? "Session goal reached"
                : "Focus session · " + duration(goal)}
          </span>
        </div>
        <div className="actions">
          <Button onClick={toggle} kind="ghost">
            {a.start ? <Pause size={18} /> : <Play size={18} />}
            {a.start ? "Pause" : "Resume"}
          </Button>
          <Button kind="primary" onClick={stop}>
            <Check size={18} />
            Finish
          </Button>
        </div>
      </div>
    );
  return (
    <div className="running">
      <Button title="Expand timer" kind="icon" onClick={() => minimize(false)}>
        <Maximize2 size={18} />
      </Button>
      <strong>{courses[a.c]}</strong>
      <span>
        {String(Math.floor(n / 60)).padStart(2, "0")}:
        {String(n % 60).padStart(2, "0")}
      </span>
      <Button title={a.start ? "Pause" : "Resume"} kind="icon" onClick={toggle}>
        {a.start ? <Pause /> : <Play />}
      </Button>
      <Button kind="ghost" onClick={stop}>
        <StopCircle size={18} />
        Finish
      </Button>
    </div>
  );
}
export default function Home() {
  const { data, state, save, flush, read, reload } = usePlanner();
  const [auto, setAuto] = useState(false),
    [reward, cheer] = useState(0);
  const prior = useRef<number | null>(null);
  useEffect(() => {
    try {
      setAuto(localStorage.getItem("auto-attend") === "true");
    } catch {}
  }, []);
  useEffect(() => {
    if (!data.profile.courses.length) return;
    const refresh = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch("/api/feeds", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "refreshAll" }),
        });
        const out = (await res.json()) as any[];
        if (Array.isArray(out) && out.some((x) => x.error))
          say("Calendar unavailable. Check Import & sync.");
        if (Array.isArray(out) && out.some((x) => x.added || x.updated)) {
          read();
          say("Calendar updated");
        }
      } catch {}
    };
    refresh();
    const handle = setInterval(refresh, 3600000);
    return () => clearInterval(handle);
  }, [data.profile.courses.length]);
  const xp = stats(data, todayISO()).xp;
  useEffect(() => {
    if (state !== "ready") return;
    if (prior.current !== null && xp > prior.current) cheer(xp - prior.current);
    prior.current = xp;
  }, [state, xp]);
  useEffect(() => {
    if (!reward) return;
    const id = setTimeout(() => cheer(0), 2600);
    return () => clearTimeout(id);
  }, [reward]);
  const [today, setToday] = useState(""),
    [day, setDay] = useState(""),
    [page, setPage] = useState(0),
    [menu, setMenu] = useState(false),
    [modal, show] = useState(""),
    [item, edit] = useState<Item | null>(null),
    [block, setBlock] = useState<Study>({
      mins: 0,
      reviewed: false,
      notes: "",
    }),
    [course, which] = useState(0),
    [when, dateBlock] = useState(""),
    [times, setTimes] = useState<string[]>([]),
    [range, period] = useState("week"),
    [timer, setTimer] = useState<Active | null>(null),
    [scope, filter] = useState("All"),
    [notice, say] = useState(""),
    [repeat, until] = useState(""),
    [minutes, amount] = useState(0),
    [hour, setHour] = useState(12);
  useEffect(() => {
    if (!modal) return listenForMenuSwipe(menu, setMenu);
  }, [menu, modal, page]);
  useEffect(() => {
    const check = () => {
      const d = todayISO();
      setToday(d);
      setDay((p) => p || d);
      setHour(
        +new Intl.DateTimeFormat("en-GB", {
          timeZone: "America/Toronto",
          hour: "2-digit",
          hourCycle: "h23",
        }).format(new Date()),
      );
    };
    check();
    const it = setInterval(check, 30000);
    try {
      setTimer(JSON.parse(localStorage.getItem("lockin_timer") || "null"));
    } catch {}
    return () => clearInterval(it);
  }, []);
  useEffect(() => {
    if (notice) {
      const timeout = setTimeout(() => say(""), 2800);
      return () => clearTimeout(timeout);
    }
  }, [notice]);
  if (!today || state === "loading" || state === "offline")
    return (
      <div className="loading">
        <img width="44" src="/favicon.svg" alt="Lock In" />
        {state === "offline" ? (
          <>
            Couldn’t load your semester.
            <Button kind="primary" onClick={read}>
              Try again
            </Button>
          </>
        ) : (
          "Loading your planner…"
        )}
      </div>
    );
  const profile = data.profile,
    courses = codes(profile),
    { goal, term, displayName } = profile;
  if (!courses.length)
    return (
      <div className="onboard">
        <div className="brand">
          <img src="/favicon.svg" alt="" />
          Lock In
        </div>
        <Setup data={data} save={save} />
        <button className="text" onClick={read}>
          Already set up in ChatGPT? Refresh
        </button>
      </div>
    );
  const calendar = profile.dates.map((x) => [x.date, x.title, term]);
  const names = profile.courses.map((x) => x.title || "Course overview");
  const selected = page >= 4 ? page - 4 : 0,
    items = data.items,
    here = items.filter((i) => i.c === selected);
  const go = (p: number) => {
    setPage(p);
    setDay(p === -5 && today < profile.start ? profile.start : today);
    setMenu(false);
    show("");
    period("week");
    window.scrollTo(0, 0);
  };
  const close = () => {
    say("");
    show("");
  };
  const settings = () => {
    setMenu(false);
    setTimes([...data.times]);
    show("settings");
  };
  function open(i: Item) {
    say("");
    edit({ ...i });
    until("");
    show("item");
  }
  function create(type = "Assignment", c = selected) {
    open(newItem(type, c, page === 1 ? day : today));
  }
  function replace(i: Item) {
    save({ ...data, items: items.map((x) => (x.id === i.id ? i : x)) });
  }
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!item) return;
    const i = { ...item, title: item.title.trim() };
    if (!i.title || (i.url && !safe(i.url))) {
      say("Enter a title and use https:// for links.");
      return;
    }
    if (i.type === "Assignment" && i.date && i.date < i.assigned) {
      say("The due date must be on or after release.");
      return;
    }
    if (i.type === "Class" && (!i.time || !i.end || i.end <= i.time)) {
      say("Choose an end time after the start.");
      return;
    }
    if (isExam(i.type)) {
      if (i.prep > i.date) {
        say("Review must start by the exam date.");
        return;
      }
      if (i.status === "Reviewed") i.done = i.minutes;
      if (i.status === "Not started") i.history = {};
      i.done = Math.min(i.minutes, i.done);
      if (i.status !== "Completed")
        i.status =
          i.done >= i.minutes
            ? "Reviewed"
            : i.done
              ? "Reviewing"
              : "Not started";
    }
    if (i.id) replace(i);
    else {
      const list = [{ ...i, id: uid() }];
      if (i.type === "Class" && repeat) {
        const group = uid();
        list[0].group = group;
        for (let d = add(i.date, 7); d <= repeat; d = add(d, 7))
          if (!skipped(profile, d))
            list.push({ ...i, id: uid(), date: d, group, status: "Scheduled" });
      }
      save({ ...data, items: [...items, ...list] });
    }
    close();
    say(i.id ? "Changes saved" : i.type + " added to " + courses[i.c]);
  }
  const updateLog = (d: string, c: number, b: Study) =>
    save({ ...data, logs: { ...data.logs, [key(d, c)]: b } });
  function session(c: number, d: string, extra = 0) {
    which(c);
    dateBlock(d);
    const s = study(data, d, c);
    setBlock({ ...s, mins: s.mins + extra, time: s.time || slots(data, d)[c] });
    show("session");
  }
  function changeTimer(a: Active | null) {
    setTimer(a);
    try {
      localStorage.setItem("lockin_timer", JSON.stringify(a));
    } catch {}
  }
  function stop() {
    if (timer)
      session(timer.c, timer.day, Math.max(0, Math.round(seconds(timer) / 60)));
    changeTimer(null);
  }
  function start(c: number, d: string) {
    if (timer) {
      say("Finish your current timer first.");
      return;
    }
    changeTimer({ day: d, c, start: Date.now(), elapsed: 0 });
  }
  const exams = items.filter((i) => isExam(i.type)).sort(sortDates);
  const work = items.filter((i) => i.type === "Assignment");
  const sessions = (d: string) =>
    courses
      .map((name, c) => {
        const s = study(data, d, c);
        return { name, c, ...s, time: s.time || slots(data, d)[c] };
      })
      .sort((a, b) => a.time.localeCompare(b.time));
  const earned = (d: string) =>
    sessions(d).reduce((a, s) => a + Math.min(s.mins, goal), 0);
  const classes = (d: string) =>
    items.filter((i) => i.type === "Class" && i.date === d).sort(sortDates);
  const releases = (d: string) =>
    work.filter(
      (i) =>
        (!!i.assigned && i.assigned === d) ||
        (d === today && i.assigned < d && i.status === "Not started"),
    );
  function planPanel(d: string, detail = false) {
    const mins = earned(d),
      list = sessions(d);
    return (
      <section className="card schedule">
        <header>
          <h2>{detail ? "Study sessions" : "Today’s plan"}</h2>
          {detail ? (
            <Button kind="text" onClick={settings}>
              <Settings2 size={16} />
              Schedule
            </Button>
          ) : (
            <Button kind="text" onClick={() => go(1)}>
              Open planner
            </Button>
          )}
        </header>
        <div className="goal">
          <Meter value={mins} max={goal * courses.length} />
          <span>
            {mins ? duration(mins) : "0h"} / {duration(goal * courses.length)}
          </span>
        </div>
        {list.map((s) => {
          const complete = s.mins >= goal,
            active = timer?.day === d && timer.c === s.c;
          return (
            <div className={"session " + (complete ? "checked" : "")} key={s.c}>
              <Button
                kind="box"
                title={
                  (complete ? "Undo study for " : "Complete session for ") +
                  s.name
                }
                onClick={() => {
                  if (active) {
                    stop();
                    return;
                  }
                  if (complete && s.mins > goal) {
                    session(s.c, d);
                    return;
                  }
                  updateLog(d, s.c, {
                    ...study(data, d, s.c),
                    mins: complete ? 0 : goal,
                  });
                }}
              >
                {complete && <Check size={15} />}
              </Button>
              <Button kind="rowmain" onClick={() => session(s.c, d)}>
                <CourseIcon c={s.c} />
                <span>
                  <strong>{s.name}</strong>
                  <small>
                    {clock(s.time) || "Set a time"} <b>·</b>{" "}
                    {s.mins ? duration(s.mins) + " logged" : duration(goal)}
                    {s.reviewed ? " · Reviewed" : ""}
                  </small>
                </span>
              </Button>
              {complete ? (
                <Button
                  title="Edit study log"
                  kind="icon"
                  onClick={() => session(s.c, d)}
                >
                  <Pencil size={17} />
                </Button>
              ) : (
                <Button
                  kind={"play " + (active ? "active" : "")}
                  title={
                    (active ? "Finish timer for " : "Start timer for ") + s.name
                  }
                  onClick={() => (active ? stop() : start(s.c, d))}
                >
                  {active ? (
                    <StopCircle size={18} />
                  ) : (
                    <Play size={16} fill="currentColor" />
                  )}
                </Button>
              )}
            </div>
          );
        })}
      </section>
    );
  }
  function reviewRow(i: Item, d: string) {
    const p = plan(i, today);
    return (
      <div className="entry" key={i.id}>
        <Button kind="rowmain" onClick={() => open(i)}>
          <CourseIcon c={i.c} />
          <span>
            <strong>{i.title}</strong>
            <small>
              {courses[i.c]} · Review {duration(p.portion(d))}
            </small>
          </span>
        </Button>
        {d === today ? (
          <Button
            kind="soft"
            onClick={() => {
              edit(i);
              amount(p.portion(d));
              show("review");
            }}
          >
            Log time
          </Button>
        ) : (
          <Button kind="text" onClick={() => go(2)}>
            Exam plan
          </Button>
        )}
      </div>
    );
  }
  function tasks(d: string, always = false) {
    const assignments = releases(d),
      reviews = exams.filter((i) => plan(i, today).portion(d) > 0),
      due = items.filter(
        (i) => isWork(i.type) && i.date === d && !assignments.includes(i),
      );
    return always || assignments.length + reviews.length + due.length > 0 ? (
      <section className="card">
        <header>
          <h2>Assignments & review</h2>
          <Button kind="text" onClick={() => create()}>
            <Plus size={16} />
            Add
          </Button>
        </header>
        {assignments.map((i) => (
          <div className="entry" key={i.id}>
            <Button kind="rowmain" onClick={() => open(i)}>
              <CourseIcon c={i.c} />
              <span>
                <strong>
                  {i.status === "Not started" ? "Start " : ""}
                  {i.title}
                </strong>
                <small>
                  {courses[i.c]} ·{" "}
                  {i.date
                    ? "Due " + fmt(i.date) + " " + clock(i.time)
                    : "Due date TBD"}
                </small>
              </span>
            </Button>
            <Button
              kind="soft"
              onClick={() =>
                i.status === "Completed"
                  ? open(i)
                  : replace({
                      ...i,
                      status:
                        i.status === "Not started" ? "Started" : "Completed",
                    })
              }
            >
              {i.status === "Not started"
                ? "Start"
                : i.status === "Started"
                  ? "Complete"
                  : "Completed"}
            </Button>
          </div>
        ))}
        {due.map((i) => itemRow(i))}
        {reviews.map((i) => reviewRow(i, d))}
        {!assignments.length && !reviews.length && !due.length && (
          <p className="hint">
            New assignments appear on their release date. Exam review is
            scheduled around your remaining workload.
          </p>
        )}
      </section>
    ) : null;
  }

  function attendance(d: string) {
    return (
      <section className="card">
        <header>
          <h2>Classes</h2>
          <Button kind="text" onClick={() => create("Class")}>
            <Plus size={16} />
            Add class
          </Button>
        </header>
        {classes(d).length ? (
          classes(d).map((i) => (
            <div className="entry" key={i.id}>
              <Button kind="rowmain" onClick={() => open(i)}>
                <CourseIcon c={i.c} />
                <span>
                  <strong>{i.title}</strong>
                  <small>
                    {courses[i.c]} · {clock(i.time) || "Time TBD"}
                    {i.end ? " – " + clock(i.end) : ""}
                    {i.room ? " · " + i.room : ""}
                  </small>
                </span>
              </Button>
              <small>
                {i.status === "Attended"
                  ? "✓ Attended"
                  : i.date < today ||
                      (i.date === today && i.end && i.end <= torontoTime())
                    ? "Unconfirmed"
                    : "Scheduled"}
              </small>
            </div>
          ))
        ) : (
          <p className="hint">
            Add lectures, labs or tutorials from Mosaic to track attendance.
          </p>
        )}
      </section>
    );
  }
  function itemRow(i: Item) {
    return (
      <div key={i.id} className="entry">
        <Button kind="rowmain" onClick={() => open(i)}>
          <span>
            <strong>{i.title}</strong>
            <small>
              {i.type}
              {i.weight ? " · " + i.weight + "%" : ""}
              {i.source ? " · " + i.source : ""}
              {i.date ? " · " + fmt(i.date) + " " + clock(i.time) : ""}
              {!["Syllabus", "Material"].includes(i.type)
                ? " · " + i.status
                : ""}
            </small>
            {i.notes && <span className="excerpt">{i.notes}</span>}
          </span>
        </Button>
        {safe(i.url) && (
          <a
            href={i.url}
            target="_blank"
            rel="noreferrer"
            className="icon"
            aria-label={"Open " + i.title}
          >
            <ExternalLink size={17} />
          </a>
        )}
        <Button title="Edit item" kind="icon" onClick={() => open(i)}>
          <Pencil size={16} />
        </Button>
      </div>
    );
  }
  const upcoming = [
    ...calendar
      .filter((a) => a[0] >= today)
      .map(([date, title, desc]) => ({
        date,
        title,
        desc,
        i: null as Item | null,
      })),
    ...items
      .filter((i) => i.date && i.status !== "Completed" && isWork(i.type))
      .map((i) => ({ date: i.date, title: i.title, desc: courses[i.c], i })),
  ].sort(
    (a, b) => a.date.localeCompare(b.date) || Number(!!b.i) - Number(!!a.i),
  );
  function events(all = false) {
    const visible = all
      ? upcoming.filter(
          (x) =>
            scope === "All" ||
            (scope === "University"
              ? !x.i
              : scope === "Assignments"
                ? x.i?.type === "Assignment"
                : x.i && isExam(x.i.type)),
        )
      : upcoming.slice(0, 4);
    return (
      <>
        {all && (
          <div className="tabs">
            {["All", "Assignments", "Tests & exams", "University"].map((s) => (
              <Button
                key={s}
                kind={s === scope ? "selected" : ""}
                onClick={() => filter(s)}
              >
                {s}
              </Button>
            ))}
          </div>
        )}
        {!visible.length && (
          <p className="hint">
            No upcoming dates. Add a deadline or test to get started.
          </p>
        )}
        {visible.map(({ date, title, desc, i }) => {
          const label = (
            <>
              <span
                className={
                  "date-tile " + (date < today ? "late" : i ? "c" + i.c : "")
                }
              >
                <span>{fmt(date, { month: "short" })}</span>
                {+date.slice(-2)}
              </span>
              <span>
                <strong>{title}</strong>
                <small>
                  {date < today ? "Overdue · " : ""}
                  {i
                    ? desc +
                      " · " +
                      i.type +
                      (i.time ? " · " + clock(i.time) : "")
                    : desc}
                </small>
              </span>
            </>
          );
          return i ? (
            <Button key={i.id} onClick={() => open(i)} kind="event">
              {label}
            </Button>
          ) : (
            <a
              key={date + title}
              className="event"
              href={registrar}
              target="_blank"
              rel="noreferrer"
            >
              {label}
            </a>
          );
        })}
      </>
    );
  }
  function upcomingPanel() {
    return (
      <section className="card upcoming">
        <header>
          <h2>Upcoming</h2>
          <Button
            kind="text"
            onClick={() => {
              filter("All");
              show("events");
            }}
          >
            View all
          </Button>
        </header>
        {events()}
      </section>
    );
  }
  function metrics(from: string, to: string, c = -1) {
    const contains = (date: string) => date >= from && date <= to;
    const matches = items.filter((i) => c < 0 || i.c === c);
    const logs = Object.entries(data.logs)
      .filter(
        ([k]) => contains(k.slice(0, 10)) && (c < 0 || k.endsWith("-" + c)),
      )
      .map(([, s]) => s);
    const cls = matches.filter((i) => i.type === "Class" && contains(i.date));
    const assigned = matches.filter(
      (i) => i.type === "Assignment" && contains(i.assigned || i.date),
    );
    const minutes = logs.reduce((a, b) => a + b.mins, 0),
      reviewed = logs.filter((s) => s.reviewed).length;
    const done = assigned.filter((i) => i.status === "Completed").length,
      started = assigned.filter((i) => i.status !== "Not started").length,
      att = cls.filter((i) => i.status === "Attended").length;
    return {
      minutes,
      reviewed,
      att,
      classes: cls.length,
      done,
      started,
      total: assigned.length,
      logs: logs.filter((s) => s.mins || s.reviewed).length,
    };
  }
  const since =
      range === "week" ? weekStart(page === 3 ? day : today) : "0000-00-00",
    to = range === "week" ? add(since, 6) : "9999-99-99";
  function summary(short = false, c = -1) {
    const m = metrics(since, to, c);
    const figures = [
      {
        icon: Clock3,
        label: "Study time",
        value: m.minutes ? duration(m.minutes) : "0h",
        sub:
          range === "week"
            ? "/ " + duration(goal * 7 * (c === -1 ? courses.length : 1))
            : "",
      },
      {
        icon: School,
        label: "Classes attended",
        value: m.att,
        sub: "/ " + m.classes,
      },
      {
        icon: ClipboardCheck,
        label: "Assignments done",
        value: m.done,
        sub: "/ " + m.total,
      },
      {
        icon: BookOpenCheck,
        label: "Sessions reviewed",
        value: m.reviewed,
        sub: "/ " + m.logs,
      },
    ];
    return (
      <section className="card summary">
        <header>
          <h2>
            {range === "week"
              ? weekStart(today) === since
                ? "This week"
                : "Week of " + fmt(since)
              : "Semester progress"}
          </h2>
          {short ? (
            <Button kind="text" onClick={() => go(3)}>
              View progress
            </Button>
          ) : (
            <select
              aria-label="Progress range"
              value={range}
              onChange={(e) => period(e.target.value)}
            >
              <option value="week">Weekly</option>
              <option value="term">All dates</option>
            </select>
          )}
        </header>
        <div className="figures">
          {figures.map(({ icon: I, label, value, sub }, j) => (
            <div key={label}>
              <span className={"c" + j + " mini"}>
                <I size={19} />
              </span>
              <div>
                <small>{label}</small>
                <strong>
                  {value} <span>{sub}</span>
                </strong>
              </div>
            </div>
          ))}
        </div>
        {!short && (
          <p className="hint">
            {m.started} of {m.total} assignments started, including {m.done}{" "}
            completed.{" "}
            {range === "week"
              ? "Grouped by release week, or by deadline if the release is unknown."
              : ""}
          </p>
        )}
      </section>
    );
  }
  function datePicker(weekly = false) {
    return (
      <div className="picker">
        <Button
          title="Previous"
          kind="icon"
          onClick={() => setDay(add(day, weekly ? -7 : -1))}
        >
          <ChevronLeft />
        </Button>
        <label>
          {weekly ? fmt(since) + " – " + fmt(to) : fmt(day, ds)}
          <input
            aria-label="Jump to date"
            type="date"
            value={day}
            onChange={(e) => e.target.value && setDay(e.target.value)}
          />
        </label>
        <Button
          title="Next"
          kind="icon"
          onClick={() => setDay(add(day, weekly ? 7 : 1))}
        >
          <ChevronRight />
        </Button>
        <Button kind="soft" onClick={() => setDay(today)}>
          Today
        </Button>
      </div>
    );
  }
  function coursePanel(title: string, ts: string[], placeholder: string) {
    const list = here
      .filter(
        (i) => ts.includes(i.type) && (i.type !== "Class" || i.date >= today),
      )
      .sort(sortDates)
      .slice(0, ts.includes("Class") ? 6 : 500);
    return (
      <section className="card">
        <header>
          <h2>{title}</h2>
          <Button kind="text" onClick={() => create(ts[0])}>
            <Plus size={16} />
            Add
          </Button>
        </header>
        {list.length ? (
          list.map(itemRow)
        ) : (
          <p className="hint">{placeholder}</p>
        )}
        {ts.includes("Syllabus") && (
          <div className="resources">
            {["SimpleSyllabus", "Avenue"].map((s) => (
              <a key={s} href={links[s]} target="_blank" rel="noreferrer">
                {s}
                <ExternalLink size={15} />
              </a>
            ))}
          </div>
        )}
      </section>
    );
  }
  function examCard(i: Item) {
    const p = plan(i, today),
      past = i.date < today,
      over = i.status === "Completed";
    return (
      <section key={i.id} className="card exam">
        <header>
          <div className="rowmain">
            <CourseIcon c={i.c} />
            <span>
              <h2>{i.title}</h2>
              <small>
                {courses[i.c]} · {i.type} · {fmt(i.date)} {clock(i.time)}
              </small>
            </span>
          </div>
          <Button kind="icon" title="Edit exam" onClick={() => open(i)}>
            <Pencil size={18} />
          </Button>
        </header>
        <div className="apart">
          <strong>{i.status}</strong>
          <span>
            {duration(i.done)} / {duration(i.minutes)}
          </span>
        </div>
        <Meter value={i.done} max={i.minutes} />
        {!over && (
          <p>
            {past
              ? "Exam date passed. Update the date or mark it completed."
              : !p.rem
                ? "Review target reached."
                : !p.count
                  ? duration(p.rem) + " remaining before the exam today."
                  : p.logged && p.count > 1
                    ? (p.first
                        ? duration(p.first) + " left today. "
                        : "Today’s target reached. ") +
                      "Then about " +
                      duration(p.pace) +
                      " a day for " +
                      (p.count - 1) +
                      (p.count === 2 ? " day." : " days.")
                    : p.count === 1
                      ? "Review " +
                        duration(p.rem) +
                        " on " +
                        fmt(p.start) +
                        "."
                      : "Review about " +
                        duration(p.pace) +
                        " a day for " +
                        p.count +
                        " days starting " +
                        fmt(p.start) +
                        "."}
          </p>
        )}
        {i.notes && <p className="hint">{i.notes}</p>}
        {!over && (
          <div className="actions">
            {!!p.rem && (
              <Button
                kind="soft"
                onClick={() => {
                  edit(i);
                  amount(Math.min(p.rem, p.first || p.pace));
                  show("review");
                }}
              >
                Log review
              </Button>
            )}
            <Button
              kind="ghost"
              onClick={() => replace({ ...i, status: "Completed" })}
            >
              Mark completed
            </Button>
          </div>
        )}
      </section>
    );
  }
  function examView() {
    return (
      <>
        <div className="lead">
          <div>
            <h2>Midterms, tests & finals</h2>
            <p>
              Review time is spread across the days before each test. Each
              session counts toward your daily course goal.
            </p>
          </div>
          <Button kind="primary" onClick={() => create("Midterm")}>
            <Plus size={18} />
            Add exam
          </Button>
        </div>
        {exams.length ? (
          <div className="grid equal">{exams.map(examCard)}</div>
        ) : (
          <section className="card">
            <h2>Plan your first review</h2>
            <p className="hint">
              Choose a course, exam date, study target and start date. Your
              daily plan will adjust as you log time.
            </p>
            {courses.map((name, c) => (
              <div className="entry" key={name}>
                <div className="rowmain">
                  <CourseIcon c={c} />
                  <strong>{name}</strong>
                </div>
                <Button kind="text" onClick={() => create("Midterm", c)}>
                  <Plus size={16} />
                  Add exam
                </Button>
              </div>
            ))}
          </section>
        )}
        <section className="card">
          <header>
            <h2>Next 7 days</h2>
          </header>
          {Array.from({ length: 7 }, (_, j) => {
            const d = add(today, j),
              active = exams.filter((i) => plan(i, today).portion(d) > 0);
            return (
              <div className="dayline" key={d}>
                <strong>
                  {fmt(d, { weekday: "short", day: "numeric", month: "short" })}
                </strong>
                <div>
                  {active.length ? (
                    active.map((i) => (
                      <Button
                        key={i.id}
                        kind={"pill c" + i.c}
                        onClick={() => open(i)}
                      >
                        {i.title} · {duration(plan(i, today).portion(d))}
                      </Button>
                    ))
                  ) : (
                    <small>No exam review</small>
                  )}
                  {courses.some(
                    (_, c) =>
                      active
                        .filter((i) => i.c === c)
                        .reduce((a, i) => a + plan(i, today).portion(d), 0) >
                      goal,
                  ) && (
                    <small className="danger">
                      Extra time needed beyond the daily course goal
                    </small>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      </>
    );
  }
  function progressView() {
    return (
      <>
        {range === "week" && datePicker(true)}
        {summary()}
        <section className="card">
          <header style={{ flexWrap: "wrap" }}>
            <h2>Course progress</h2>
            <a className="text" href="/attendance-demo">
              Try check-in demo
            </a>
          </header>
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  {[
                    "Course",
                    "Study time",
                    "Attended",
                    "Started",
                    "Completed",
                    "Reviewed",
                  ].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {courses.map((s, c) => {
                  const m = metrics(since, to, c);
                  return (
                    <tr key={s}>
                      <td>
                        <Button kind="rowmain" onClick={() => go(c + 4)}>
                          <CourseIcon c={c} />
                          {s}
                        </Button>
                      </td>
                      <td>{duration(m.minutes)}</td>
                      <td>
                        {m.att} / {m.classes}
                      </td>
                      <td>
                        {m.started} / {m.total}
                      </td>
                      <td>
                        {m.done} / {m.total}
                      </td>
                      <td>
                        {m.reviewed} / {m.logs}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
        <section className="card">
          <h2>Study log</h2>
          {!Object.keys(data.logs).some(
            (k) => k.slice(0, 10) >= since && k.slice(0, 10) <= to,
          ) && (
            <p className="hint">
              Check off a session or log time in the planner to see it here.
            </p>
          )}
          {Object.entries(data.logs)
            .filter(([k]) => k.slice(0, 10) >= since && k.slice(0, 10) <= to)
            .sort()
            .reverse()
            .map(([k, b]) => (
              <Button
                key={k}
                kind="entry full"
                onClick={() => session(+k.slice(11), k.slice(0, 10))}
              >
                <span>
                  <strong>{courses[+k.slice(11)]}</strong>
                  <small>
                    {fmt(k.slice(0, 10))} · {duration(b.mins)} ·{" "}
                    {b.reviewed ? "Reviewed" : "To review"}
                  </small>
                  {b.notes && <span className="excerpt">{b.notes}</span>}
                </span>
                <Pencil size={16} />
              </Button>
            ))}
        </section>
      </>
    );
  }

  function editor(i: Item) {
    const t = i.type,
      test = isExam(t),
      scheduled = test || t === "Class",
      link = ["Syllabus", "Material"].includes(t),
      assignment = t === "Assignment";
    const patch = (o: Partial<Item>) => {
      say("");
      edit({ ...i, ...o });
    };
    const field = (
      label: string,
      k: "title" | "date" | "time" | "assigned" | "prep" | "url" | "weight",
      type = "text",
      required = false,
      placeholder = "",
    ) => (
      <label>
        {label}
        <input
          type={type}
          value={i[k]}
          required={required}
          placeholder={placeholder}
          min={
            type === "number"
              ? 0
              : k === "date" && assignment
                ? i.assigned
                : undefined
          }
          max={
            type === "number"
              ? 100
              : k === "prep" && i.date
                ? i.date
                : undefined
          }
          step={type === "number" ? "any" : undefined}
          pattern={
            type === "url"
              ? "https?://.+"
              : k === "title"
                ? ".*\\S.*"
                : undefined
          }
          maxLength={k === "title" ? 160 : 1600}
          onChange={(e) => patch({ [k]: e.target.value })}
        />
      </label>
    );
    return (
      <form onSubmit={submit}>
        <fieldset disabled={i.type === "Class" && i.status === "Attended"}>
          <div className="pair">
            <label>
              Course
              <select
                value={i.c}
                onChange={(e) => patch({ c: +e.target.value })}
              >
                {courses.map((n, c) => (
                  <option key={n} value={c}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Type
              <select
                disabled={!!i.id}
                value={t}
                onChange={(e) => {
                  const type = e.target.value;
                  edit({
                    ...newItem(type, i.c, page === 1 ? day : today),
                    title: i.title,
                    source: i.source,
                    url: i.url,
                    notes: i.notes,
                    ...(isExam(type) && test
                      ? { date: i.date, time: i.time, prep: i.prep }
                      : {}),
                  });
                }}
              >
                {types.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
          </div>
          {field(
            "Title",
            "title",
            "text",
            true,
            assignment
              ? "e.g. Assignment 1"
              : test
                ? "e.g. " + t + " 1"
                : t + " title",
          )}
          {assignment && (
            <div className="pair">
              {field("Assigned on", "assigned", "date")}
              {field("Due date", "date", "date")}
            </div>
          )}
          {t === "Class" && (
            <div className="pair">
              <label>
                Room
                <input
                  value={i.room || ""}
                  onChange={(e) => patch({ room: e.target.value })}
                />
              </label>
              <label>
                End time
                <input
                  type="time"
                  required
                  value={i.end || ""}
                  onChange={(e) => patch({ end: e.target.value })}
                />
              </label>
            </div>
          )}
          {scheduled && (
            <div className="pair">
              {field("Date", "date", "date", true)}
              {field("Time (Toronto)", "time", "time", t === "Class")}
            </div>
          )}
          {t === "Class" && !i.id && (
            <label>
              Repeat weekly through (optional)
              <input
                type="date"
                min={i.date || today}
                max={profile.classesEnd}
                value={repeat}
                onChange={(e) => until(e.target.value)}
              />
              <small>Skips reading week and Good Friday.</small>
            </label>
          )}
          {test && (
            <>
              <div className="pair">
                {field("Review starts", "prep", "date", true)}
                <label>
                  Target hours
                  <input
                    required
                    type="number"
                    min=".25"
                    max="500"
                    step=".25"
                    value={i.minutes ? i.minutes / 60 : ""}
                    onChange={(e) =>
                      patch({
                        minutes: Math.round(+e.target.value * 60),
                        status:
                          i.status === "Reviewed" ? "Reviewing" : i.status,
                      })
                    }
                  />
                </label>
              </div>
              <label>
                Review minutes already done
                <input
                  type="number"
                  min="0"
                  max={i.minutes}
                  value={i.done || ""}
                  placeholder="0"
                  onChange={(e) =>
                    patch({ done: +e.target.value, status: "Reviewing" })
                  }
                />
                <small>
                  Use Log review on the exam plan to also count time in your
                  study log.
                </small>
              </label>
            </>
          )}
          {assignment && (
            <div className="pair">
              {field("Due time (Toronto)", "time", "time")}
              {field("Weight (%)", "weight", "number")}
            </div>
          )}
          {(assignment || test || t === "Requirement") && (
            <label>
              Mark earned (%)
              <input
                type="number"
                min="0"
                max="100"
                step="any"
                placeholder="Ungraded"
                value={i.score ?? ""}
                onChange={(e) => patch({ score: e.target.value })}
              />
            </label>
          )}
          {t === "Class" && <label>Source{source(i)}</label>}
          {!link && t !== "Class" && (
            <div className="pair">
              <label>
                Status
                <select
                  value={i.status}
                  onChange={(e) =>
                    patch({
                      status: e.target.value,
                      ...(test && e.target.value === "Not started"
                        ? { done: 0 }
                        : {}),
                    })
                  }
                >
                  {statuses(t).map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              {test || t === "Requirement" ? (
                field("Weight (%)", "weight", "number")
              ) : (
                <label>Source{source(i)}</label>
              )}
            </div>
          )}
          {(link || test || t === "Requirement") && (
            <label>Source{source(i)}</label>
          )}
          {field(
            link ? "Link" : "Link (optional)",
            "url",
            "url",
            link,
            "https://",
          )}
          <label>
            Notes
            <textarea
              placeholder="Paste course information here"
              rows={3}
              value={i.notes}
              onChange={(e) => patch({ notes: e.target.value })}
            />
          </label>
        </fieldset>
        {i.type === "Class" && i.status === "Attended" && (
          <small>
            Verified attendance ·{" "}
            {i.checkedAt ? new Date(i.checkedAt).toLocaleString() : i.date}
          </small>
        )}
        {i.id && (
          <Button kind="danger remove" onClick={() => show("delete")}>
            <Trash2 size={16} />
            Delete item
          </Button>
        )}
        {notice && (
          <p role="alert" className="danger">
            {notice}
          </p>
        )}
        {i.type === "Class" && i.status === "Attended" ? (
          <Button kind="ghost" onClick={close}>
            Close
          </Button>
        ) : (
          footer(i.id ? "Save changes" : "Add item")
        )}
      </form>
    );
  }
  function source(i: Item) {
    return (
      <select
        value={i.source}
        onChange={(e) => edit({ ...i, source: e.target.value })}
      >
        <option value="">Choose source</option>
        {[...Object.keys(links), "Other"].map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
    );
  }
  function footer(label: string) {
    return (
      <div className="actions bottom">
        <Button kind="ghost" onClick={close}>
          Cancel
        </Button>
        <button className="primary" type="submit">
          {label}
        </button>
      </div>
    );
  }
  function dialogs() {
    if (modal === "item" && item)
      return (
        <Dialog title={item.id ? "Edit item" : "Add item"} close={close}>
          {editor(item)}
        </Dialog>
      );
    if (modal === "events")
      return (
        <Dialog title="Upcoming dates" close={close}>
          {events(true)}
          <div className="actions bottom">
            <Button kind="primary" onClick={() => create()}>
              <Plus size={17} />
              Add item
            </Button>
          </div>
        </Dialog>
      );
    if (modal === "delete" && item) {
      const remove = (series = false) => {
        save({
          ...data,
          skipIds: item.external
            ? [...(data.skipIds || []), item.external]
            : data.skipIds,
          items: items.filter(
            (i) =>
              i.id !== item.id &&
              !(series && i.group === item.group && i.date >= item.date),
          ),
        });
        close();
      };
      return (
        <Dialog title="Delete item?" close={() => show("item")}>
          <p>
            {item.title} will be removed from the planner. Logged study time is
            kept.
          </p>
          <div className="actions">
            <Button kind="ghost" onClick={() => show("item")}>
              Cancel
            </Button>
            <Button kind="danger" onClick={() => remove()}>
              Delete
            </Button>
            {item.group && (
              <Button kind="danger" onClick={() => remove(true)}>
                Delete this and future classes
              </Button>
            )}
          </div>
        </Dialog>
      );
    }
    if (modal === "review" && item)
      return (
        <Dialog title="Log exam review" close={close}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const s = study(data, today, item.c),
                done = item.done + minutes;
              save({
                ...data,
                items: items.map((i) =>
                  i.id === item.id
                    ? {
                        ...i,
                        done,
                        history: {
                          ...i.history,
                          [today]: (i.history?.[today] || 0) + minutes,
                        },
                        status: done >= i.minutes ? "Reviewed" : "Reviewing",
                      }
                    : i,
                ),
                logs: {
                  ...data.logs,
                  [key(today, item.c)]: {
                    ...s,
                    mins: s.mins + minutes,
                    reviewed: true,
                  },
                },
              });
              close();
              say("Review logged for today");
            }}
          >
            <p>
              {item.title} · {courses[item.c]}
            </p>
            <label>
              Minutes studied today
              <input
                type="number"
                value={minutes || ""}
                min="1"
                max={item.minutes - item.done}
                required
                onChange={(e) => amount(+e.target.value)}
              />
            </label>
            <small>
              Also adds these minutes to today’s course session. To count time
              you’ve already logged, edit the exam’s review minutes instead.
            </small>
            {footer("Log review")}
          </form>
        </Dialog>
      );
    if (modal === "session")
      return (
        <Dialog title={courses[course]} close={close}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateLog(when, course, {
                ...block,
                time:
                  block.time === slots(data, when)[course]
                    ? undefined
                    : block.time,
              });
              close();
              say("Session updated");
            }}
          >
            <p>{fmt(when, ds)}</p>
            <div className="pair">
              <label>
                Start time
                <input
                  type="time"
                  required
                  value={block.time}
                  onChange={(e) => setBlock({ ...block, time: e.target.value })}
                />
              </label>
              <label>
                Minutes studied
                <input
                  type="number"
                  min="0"
                  max="1440"
                  placeholder="0"
                  value={block.mins || ""}
                  onChange={(e) =>
                    setBlock({ ...block, mins: +e.target.value })
                  }
                />
              </label>
            </div>
            <label className="tick">
              <input
                type="checkbox"
                checked={block.reviewed}
                onChange={(e) =>
                  setBlock({ ...block, reviewed: e.target.checked })
                }
              />
              Material reviewed
            </label>
            <label>
              Study notes
              <textarea
                rows={4}
                value={block.notes}
                onChange={(e) => setBlock({ ...block, notes: e.target.value })}
              />
            </label>
            {footer("Save session")}
          </form>
        </Dialog>
      );
    if (modal === "settings")
      return (
        <Dialog title="Daily schedule" close={close}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save({ ...data, times, customTimes: true });
              close();
              say("Daily schedule updated");
            }}
          >
            <p>
              Set fixed times every day or use automatic scheduling around your
              timetable. Times are in Toronto.
            </p>
            {courses.map((n, c) => (
              <label className="time-row" key={c}>
                <CourseIcon c={c} />
                {n}
                <input
                  type="time"
                  required
                  value={times[c]}
                  onChange={(e) =>
                    setTimes(
                      times.map((t, k) => (k === c ? e.target.value : t)),
                    )
                  }
                />
              </label>
            ))}
            <Button
              kind="ghost"
              onClick={() => {
                save({
                  ...data,
                  customTimes: false,
                  times: defaultTimes(profile),
                });
                close();
                say("Scheduling around classes");
              }}
            >
              Fit around my classes
            </Button>
            {footer("Save schedule")}
          </form>
        </Dialog>
      );
    return null;
  }
  const left =
    courses.length - sessions(today).filter((s) => s.mins >= goal).length;
  const banner = (
    <div className="banner">
      <div className="season">
        <NotebookText size={17} />
        {term}
      </div>
      <h1>
        Good {hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"}
        {displayName ? ", " + displayName : ""}
      </h1>
      <p>
        {left
          ? "You have " +
            left +
            " study session" +
            (left === 1 ? "" : "s") +
            " left today."
          : "All study sessions are complete."}
      </p>
      <Wins data={data} today={today} />
    </div>
  );
  const side = (
    <aside className={menu ? "open" : ""}>
      <div className="brand">
        <img src="/favicon.svg" alt="" />
        Lock In
        <Button
          kind="mobile icon"
          title="Close navigation"
          onClick={() => setMenu(false)}
        >
          <X />
        </Button>
      </div>
      <nav>
        {nav.map((n, k) => {
          const I = navIcons[k];
          return (
            <Button
              key={n}
              kind={page === k ? "current" : ""}
              onClick={() => go(k)}
            >
              <I size={20} />
              {n}
            </Button>
          );
        })}
      </nav>
      <nav>
        {[4, 0, 1, 2, 3].map((k) => {
          const I = symbols[k];
          return (
            <Button
              key={k}
              kind={page === -1 - k ? "current" : ""}
              onClick={() => go(-1 - k)}
            >
              <I size={20} />
              {pages[k]}
            </Button>
          );
        })}
      </nav>
      <h3>Courses</h3>
      <nav className="courses">
        {courses.map((n, k) => (
          <Button
            key={n}
            kind={page === 4 + k ? "current" : ""}
            onClick={() => go(k + 4)}
          >
            <CourseIcon c={k} />
            {n}
          </Button>
        ))}
      </nav>
      <h3>Quick links</h3>
      <nav className="links">
        {Object.entries(links).map(([n, url], k) => {
          const I = linkIcons[k];
          return (
            <a key={n} href={url} target="_blank" rel="noreferrer">
              <I size={18} />
              {n}
              <ExternalLink size={14} />
            </a>
          );
        })}
      </nav>
      <div className="profile">
        <span>
          {displayName
            ? displayName
                .split(/\s+/)
                .slice(0, 2)
                .map((n) => n[0])
                .join("")
                .toUpperCase()
            : "LI"}
        </span>
        <div>
          <strong>{displayName || "My planner"}</strong>
          <small>McMaster University</small>
        </div>
        <Button kind="icon" title="Daily schedule" onClick={settings}>
          <Settings2 size={18} />
        </Button>
      </div>
    </aside>
  );
  return (
    <>
      {menu && (
        <button
          className="veil"
          aria-label="Close menu"
          onClick={() => setMenu(false)}
        />
      )}
      {side}
      <main>
        <div className="content">
          <div className="top">
            <Button
              kind="mobile icon"
              title="Open navigation"
              onClick={() => setMenu(true)}
            >
              <Menu />
            </Button>
            <h1>
              {page < 0 ? pages[-1 - page] : nav[page] || courses[selected]}
            </h1>
            <span className="today">
              <CalendarDays size={17} />
              {fmt(today, ds)}
            </span>
            <Button
              kind="primary"
              onClick={() => create(page === 2 ? "Midterm" : "Assignment")}
            >
              <Plus size={19} />
              Add item
            </Button>
          </div>
          {["error", "conflict"].includes(state) && (
            <div className="alert">
              {state === "error"
                ? "Changes haven’t saved yet."
                : "Another device updated this plan. Reload to discard local edits."}
              <Button kind="ghost" onClick={state === "error" ? flush : reload}>
                {state === "error" ? "Retry" : "Reload"}
              </Button>
            </div>
          )}
          <CheckIn
            data={data}
            read={read}
            auto={auto}
            ready={state === "ready" && !modal}
          />
          {page === -1 && (
            <Grades
              data={data}
              open={open}
              create={(c) => create("Requirement", c)}
            />
          )}
          {page === -2 && <Practice data={data} save={save} />}
          {page === -3 && (
            <>
              <ChildsPanel read={read} />
              <Feeds read={read} />
              <Importer data={data} save={save} />
            </>
          )}
          {page === -4 && (
            <>
              <section className="card">
                <header>
                  <h2>Study schedule</h2>
                  <Button kind="ghost" onClick={settings}>
                    Edit times
                  </Button>
                </header>
                <p>
                  {data.customTimes
                    ? "Fixed start times"
                    : "Automatically scheduled around classes"}{" "}
                  · Toronto
                </p>
              </section>
              <Setup data={data} save={save} />
              <Privacy
                data={data}
                read={read}
                auto={auto}
                toggle={() => {
                  localStorage.setItem("auto-attend", String(!auto));
                  setAuto(!auto);
                }}
              />
            </>
          )}
          {page === -5 && (
            <>
              {datePicker(true)}
              <section className="card">
                <header>
                  <h2>Weekly timetable</h2>
                  <Button kind="text" onClick={() => go(-3)}>
                    Import calendar
                  </Button>
                </header>
                <p className="hint">
                  Import your Mosaic calendar or add a class with a weekly
                  repeat date.
                </p>
                {Array.from({ length: 7 }, (_, j) => {
                  const d = add(weekStart(day), j);
                  return (
                    <div key={d} className="dayline">
                      <button
                        className="text"
                        onClick={() => {
                          setPage(1);
                          setDay(d);
                        }}
                      >
                        {fmt(d, {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                        })}
                      </button>
                      <div>
                        {classes(d).length ? (
                          classes(d).map((i) => (
                            <button
                              className="classpill"
                              key={i.id}
                              onClick={() => open(i)}
                            >
                              <strong>
                                {courses[i.c]} · {i.title}
                              </strong>
                              <small>
                                {clock(i.time)} – {clock(i.end || "")} ·{" "}
                                {i.room}
                              </small>
                            </button>
                          ))
                        ) : (
                          <small>No scheduled classes</small>
                        )}
                      </div>
                    </div>
                  );
                })}
              </section>
            </>
          )}
          {page === 0 && (
            <>
              {banner}
              <div className="grid">
                {planPanel(today)}
                {upcomingPanel()}
              </div>
              {tasks(today)}
              {classes(today).length > 0 && attendance(today)}
              {summary(true)}
            </>
          )}
          {page === 1 && (
            <>
              {datePicker()}
              <div className="grid">
                <div className="stack">
                  {planPanel(day, true)}
                  {attendance(day)}
                </div>
                <div className="stack">
                  {tasks(day, true)}
                  {upcomingPanel()}
                </div>
              </div>
            </>
          )}
          {page === 2 && examView()}
          {page === 3 && (
            <>
              {<Wins data={data} today={today} full />}
              {progressView()}
            </>
          )}
          {page >= 4 && page < 4 + courses.length && (
            <>
              <div className={"courseTitle c" + (selected % icons.length)}>
                <CourseIcon c={selected} />
                <h2>{names[selected]}</h2>
              </div>
              {summary(false, selected)}
              <div className="grid equal">
                <div className="stack">
                  {coursePanel(
                    "Assignments & deadlines",
                    ["Assignment"],
                    "Add an assignment with its release date and deadline.",
                  )}
                  {coursePanel(
                    "Tests & exams",
                    ["Midterm", "Final", "Test"],
                    "Add a test date to generate a review plan.",
                  )}
                  {coursePanel(
                    "Classes",
                    ["Class"],
                    "Add a recurring class from Mosaic.",
                  )}
                </div>
                <div className="stack">
                  {coursePanel(
                    "Syllabus & materials",
                    ["Syllabus", "Material"],
                    "Save direct course links from your learning portals.",
                  )}
                  {coursePanel(
                    "Requirements",
                    ["Requirement"],
                    "Record grading weights, required labs or other course rules.",
                  )}
                  {coursePanel(
                    "Notes",
                    ["Note"],
                    "Keep lecture notes and mark them reviewed.",
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </main>
      {timer && courses[timer.c] && (
        <Running
          courses={courses}
          goal={goal}
          a={timer}
          stop={stop}
          toggle={() =>
            changeTimer(
              timer.start
                ? {
                    ...timer,
                    elapsed: timer.elapsed + Date.now() - timer.start,
                    start: 0,
                  }
                : { ...timer, start: Date.now() },
            )
          }
        />
      )}
      {dialogs()}
      {reward > 0 && (
        <div className="reward" role="status">
          <Check size={18} /> +{reward} XP
        </div>
      )}
      {notice && !modal && !reward && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
    </>
  );
}
