import { blank, defaultTimes, type Profile } from "./profile";
export const links: Record<string, string> = {
  Avenue: "https://avenue.mcmaster.ca/",
  Mosaic: "https://mosaic.mcmaster.ca/",
  SimpleSyllabus: "https://mcmaster.simplesyllabusca.com/en-US/",
  ChildsMath: "https://www.childsmath.ca/childsa/forms/main_login.php",
};
export const registrar = "https://registrar.mcmaster.ca/dates-and-deadlines/";
export const types = [
  "Assignment",
  "Midterm",
  "Final",
  "Test",
  "Class",
  "Note",
  "Syllabus",
  "Material",
  "Requirement",
];
export const isExam = (type: string) =>
  ["Midterm", "Final", "Test"].includes(type);
export const isWork = (t: string) => t === "Assignment" || isExam(t);
export const statuses = (t: string) =>
  t === "Assignment"
    ? ["Not started", "Started", "Completed"]
    : isExam(t)
      ? ["Not started", "Reviewing", "Reviewed", "Completed"]
      : t === "Class"
        ? ["Scheduled", "Attended", "Missed"]
        : t === "Note"
          ? ["To review", "Reviewed"]
          : ["Open", "Completed"];
export type Item = {
  id: string;
  c: number;
  title: string;
  type: string;
  date: string;
  time: string;
  assigned: string;
  status: string;
  source: string;
  url: string;
  notes: string;
  minutes: number;
  done: number;
  weight: string;
  prep: string;
  group?: string;
  history?: Record<string, number>;
  room?: string;
  end?: string;
  external?: string;
  score?: string;
  checkedAt?: string;
  series?: string;
  sourceKey?: string;
  imported?: boolean;
};
export type Study = {
  mins: number;
  reviewed: boolean;
  notes: string;
  time?: string;
};
export type Data = {
  items: Item[];
  logs: Record<string, Study>;
  times: string[];
  profile: Profile;
  practiceFor?: string[];
  rooms?: string[];
  practice?: Question[];
  attempts?: Attempt[];
  sync?: string;
  customTimes?: boolean;
  skipIds?: string[];
  daily?: Record<string, string[]>;
};
export const empty: Data = {
  items: [],
  logs: {},
  times: [],
  profile: blank,
};
export const key = (day: string, c: number) => day + "-" + c;
export function study(data: Data, day: string, c: number): Study {
  return data.logs[key(day, c)] || { mins: 0, reviewed: false, notes: "" };
}
export const todayISO = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Toronto" }).format(
    new Date(),
  );
export const fmt = (
  d: string,
  opt: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" },
) => new Date(d + "T12:00:00").toLocaleDateString("en-US", opt);
export const add = (d: string, n: number) =>
  new Date(Date.parse(d + "T12:00Z") + n * 86400000).toISOString().slice(0, 10);
export const days = (a: string, b: string) =>
  Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
export const weekStart = (d: string) =>
  add(d, -((new Date(d + "T12:00Z").getUTCDay() + 6) % 7));
export const duration = (m: number) =>
  m >= 60
    ? Math.floor(m / 60) + "h" + (m % 60 ? " " + (m % 60) + "m" : "")
    : m + "m";
export const clock = (t: string) =>
  t
    ? (+t.slice(0, 2) % 12 || 12) +
      t.slice(2) +
      (+t.slice(0, 2) < 12 ? " AM" : " PM")
    : "";
export const sortDates = (a: Item, b: Item) =>
  (a.date + a.time).localeCompare(b.date + b.time);
export function newItem(type: string, c: number, day: string): Item {
  return {
    id: "",
    c,
    type,
    title: "",
    date: type === "Class" ? day : "",
    time: "",
    assigned: day,
    status: statuses(type)[0],
    source: "",
    url: "",
    notes: "",
    minutes: type === "Final" ? 720 : type === "Midterm" ? 480 : 180,
    done: 0,
    weight: "",
    prep: day,
  };
}

export function plan(i: Item, today: string) {
  const start = i.prep > today ? i.prep : today;
  const count = days(start, i.date);
  const rem = i.status === "Completed" ? 0 : Math.max(0, i.minutes - i.done);
  const logged =
    start === today ? Math.min(i.history?.[today] || 0, i.done) : 0;
  const first =
    count > 0 ? Math.max(0, Math.ceil((rem + logged) / count) - logged) : 0;
  const pace = count > 1 ? Math.ceil((rem - first) / (count - 1)) : rem;
  function portion(day: string) {
    const step = days(start, day);
    if (step < 0 || day >= i.date || !rem) return 0;
    if (!step) return first;
    return (
      Math.ceil(((rem - first) * step) / (count - 1)) -
      Math.ceil(((rem - first) * (step - 1)) / (count - 1))
    );
  }
  return { start, count, rem, pace, portion, first, logged };
}

export type Question = {
  c: number;
  q: string;
  options: string[];
  correct: number;
  why: string;
  topic?: string;
};
export type Attempt = { day: string; c: number; total: number; right: number };
export const torontoTime = (d = new Date()) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Toronto",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(d);
export const inClass = (i: Item, date = todayISO(), time = torontoTime()) =>
  i.type === "Class" &&
  i.date === date &&
  !!i.time &&
  !!i.end &&
  i.time <= time &&
  i.end > time;
export const locKey = (i: Item) =>
  i.c + "|" + (i.group || i.title) + "|" + (i.room || "").trim().toLowerCase();
export type Point = { lat: number; lon: number };
export function distance(a: Point, b: Point) {
  const rad = Math.PI / 180;
  return (
    12742000 *
    Math.asin(
      Math.min(
        1,
        Math.sqrt(
          Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
            Math.cos(a.lat * rad) *
              Math.cos(b.lat * rad) *
              Math.sin(((b.lon - a.lon) * rad) / 2) ** 2,
        ),
      ),
    )
  );
}
export const radius = 40;

// logs and room pins use course positions. sorting these would move someone's notes to a different class.
export function configure(data: Data, profile: Profile): Data {
  const old = data.profile;
  if (old.courses.some((x, i) => profile.courses[i]?.code !== x.code))
    throw Error("Keep existing course codes in their original order.");
  const times = defaultTimes(profile);
  const retain = (prior: string[]) => times.map((t, i) => prior[i] || t);
  return {
    ...data,
    profile,
    times: data.customTimes ? retain(data.times) : times,
    daily: Object.fromEntries(
      Object.entries(data.daily ?? {}).map(([k, v]) => [k, retain(v)]),
    ),
  };
}
export function slots(data: Data, d: string) {
  if (data.daily?.[d]) return data.daily[d];
  if (data.customTimes) return data.times;
  const busy = data.items
    .filter((i) => i.type === "Class" && i.date === d && i.time)
    .map((i) => [i.time, i.end || i.time]);
  const goal = data.profile.goal;
  let last = "00:00";
  return data.times.map((t) => {
    let minutes = Math.max(
      +t.slice(0, 2) * 60 + +t.slice(3),
      +last.slice(0, 2) * 60 + +last.slice(3),
    );
    const fmt = (m: number) =>
      String(Math.floor(m / 60)).padStart(2, "0") +
      ":" +
      String(m % 60).padStart(2, "0");
    while (
      minutes <= 1440 - goal &&
      busy.some(
        ([a, b]) => fmt(minutes + goal + 10) > a && fmt(minutes - 10) < b,
      )
    )
      minutes += 5;
    last = fmt(minutes + goal + 10);
    return minutes <= 1440 - goal ? fmt(minutes) : "";
  });
}
export function grade(n: number) {
  return [90, 85, 80, 77, 73, 70, 67, 63, 60, 57, 53, 50, 0].findIndex(
    (x) => n >= x,
  );
}
export function marks(items: Item[], c: number) {
  const list = items.filter((i) => i.c === c && Number(i.weight) > 0);
  const graded = list.filter((i) => i.score !== undefined && i.score !== "");
  const weight = graded.reduce((a, i) => a + Number(i.weight), 0),
    earned = graded.reduce(
      (a, i) => a + (Number(i.score) * Number(i.weight)) / 100,
      0,
    );
  const avg = weight ? (earned * 100) / weight : null;
  return {
    list,
    avg,
    weight,
    earned,
    gpa: avg === null ? null : 12 - grade(avg),
    planned: list.reduce((a, i) => a + Number(i.weight), 0),
  };
}
export function stats(data: Data, today: string) {
  const activity: Record<string, number> = {};
  let xp = 0;
  for (const [k, s] of Object.entries(data.logs)) {
    const d = k.slice(0, 10);
    if (d > today || !s.mins) continue;
    activity[d] = (activity[d] || 0) + s.mins;
    xp +=
      Math.floor(Math.min(data.profile.goal, s.mins) / 5) +
      (s.reviewed ? 3 : 0);
  }
  for (const i of data.items) {
    if (i.type === "Class" && i.status === "Attended") {
      activity[i.date] = (activity[i.date] || 0) + 1;
      xp += 15;
    }
    if (i.type === "Assignment" && i.assigned <= today)
      xp += i.status === "Completed" ? 25 : i.status === "Started" ? 5 : 0;
  }
  let streak = 0;
  for (
    let d = activity[today] ? today : add(today, -1);
    activity[d];
    d = add(d, -1)
  )
    streak++;
  return { xp, streak, activity };
}
