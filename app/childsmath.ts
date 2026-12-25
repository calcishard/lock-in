import { type Data, type Item } from "./model";
import { codes, inTerm, wrongTerm, type Profile } from "./profile";
import {
  findCourse,
  merge,
  normalize,
  clean,
  parseLines,
  textKey,
} from "./imports";

export const outcomes = [
  "checked",
  "no_courses",
  "sign_in",
  "unavailable",
  "partial",
] as const;
export type ChildsCheck = {
  outcome: (typeof outcomes)[number];
  at: string;
  lastComplete?: string;
  courses: string[];
  added: number;
  updated: number;
  skipped: number;
  received: number;
};
export const childTypes = [
  "Assignment",
  "Test",
  "Midterm",
  "Final",
  "Material",
  "Syllabus",
  "Requirement",
];
export const childKey = (owner: string) => "childsmath:" + owner;

function materialURL(input: string) {
  if (!input) return "";
  const u = new URL(input);
  if (
    u.protocol !== "https:" ||
    ![
      "www.childsmath.ca",
      "childsmath.ca",
      "avenue.cllmcmaster.ca",
      "avenue.mcmaster.ca",
      "ms.mcmaster.ca",
      "math.mcmaster.ca",
    ].includes(u.hostname) ||
    u.username ||
    u.password ||
    u.port ||
    /login|logout|auth|session|token|submit|attempt/i.test(u.pathname) ||
    u.hash ||
    [...u.searchParams].some(([key, v]) => {
      return (
        !/^((assign|id|ou|srcou|week|file|module|page|term|comp))$/i.test(
          key,
        ) || !/^\d{1,9}$/.test(v)
      );
    })
  )
    throw Error("Use a stable course link.");
  return u.href;
}
function row(x: any, allowed: string[], p: Profile) {
  const catalog = codes(p);
  const c = catalog.indexOf(x.course);
  if (
    c < 0 ||
    !allowed.includes(x.course) ||
    !childTypes.includes(x.type) ||
    typeof x.title !== "string" ||
    !x.title.trim() ||
    x.title.length > 160 ||
    findCourse(x.title, p, c) !== c ||
    /\b(tentative|tba|tbd|cancelled|canceled|postponed|estimated)\b/i.test(
      x.title,
    ) ||
    !/^[a-z0-9_.-]{1,90}$/i.test(x.sourceId || "")
  )
    throw Error("Unconfirmed coursework");
  if (x.date && !inTerm(p, x.date)) throw Error("Invalid deadline");
  if (x.assigned && !x.date) throw Error("Missing due date");
  if (x.time && !x.date) throw Error("Missing date");
  if (x.weight && !(+x.weight > 0 && +x.weight <= 100))
    throw Error("Invalid weight");
  const url = materialURL(x.url);
  if (["Material", "Syllabus"].includes(x.type) && !url)
    throw Error("Missing link");
  return normalize(
    {
      course: x.course,
      title: x.title.trim(),
      type: x.type,
      source: "ChildsMath",
      sourceId: x.sourceId,
      date: x.date,
      time: x.time,
      assigned: x.assigned,
      weight: x.weight,
      url,
      notes: typeof x.notes === "string" ? x.notes.slice(0, 500) : "",
    },
    p,
  );
}
export function ingestChilds(data: Data, args: any, previous?: ChildsCheck) {
  const catalog = codes(data.profile);
  const { outcome, checkedCourses, items } = args;
  const canImport = outcome === "checked" || outcome === "partial";
  if (
    !outcomes.includes(outcome) ||
    !Array.isArray(items) ||
    items.length > 100 ||
    !Array.isArray(checkedCourses) ||
    checkedCourses.length > catalog.length ||
    checkedCourses.some((x) => !catalog.includes(x)) ||
    (!canImport && (checkedCourses.length || items.length)) ||
    (outcome === "checked" && !checkedCourses.length)
  )
    throw Error(
      "Report the actual portal status and supported courses checked.",
    );
  const records = new Map<string, Item | null>();
  let skipped = 0;
  for (const x of items) {
    try {
      const i = row(x, checkedCourses, data.profile);
      const key = i.external!;
      const old = records.get(key);
      if (
        old === null ||
        (old &&
          (old.date !== i.date ||
            old.time !== i.time ||
            old.assigned !== i.assigned ||
            old.type !== i.type ||
            old.title !== i.title))
      ) {
        if (old) skipped++;
        skipped++;
        records.set(key, null);
      } else records.set(key, i);
    } catch {
      skipped++;
    }
  }
  const rows = [...records.values()].filter((i): i is Item => !!i);
  const { data: next, added, updated } = merge(data, rows, false, catalog);
  const at = new Date().toISOString();
  if (added + updated) next.sync = at;
  const status: ChildsCheck = {
    at,
    outcome: skipped ? "partial" : outcome,
    courses: [...new Set<string>(checkedCourses)],
    added,
    updated,
    skipped,
    received: items.length,
    lastComplete:
      !skipped && (outcome === "checked" || outcome === "no_courses")
        ? at
        : previous?.lastComplete,
  };
  return { data: next, status };
}

// two dates in one row and somehow the first one is almost never the due date
export function parseImportantDates(raw: string, course: number, p: Profile) {
  const courses = codes(p);
  const out: Item[] = [];
  let current = course,
    due = -1,
    release = -1,
    name = 0;
  for (const line of raw.split(/\r?\n/).slice(0, 2500)) {
    const s = line.trim();
    if (!s) continue;
    if (wrongTerm(p, s)) {
      current = -1;
      continue;
    }
    const which = findCourse(s, p, -2);
    if (
      which !== -2 &&
      !/(?:due|deadline|assignment|midterm|test|quiz)/i.test(s)
    ) {
      current = which;
      due = release = -1;
      name = 0;
      continue;
    }
    if (current < 0 || findCourse(s, p, current) !== current) continue;
    const cells = line.split(/\t|\s{3,}/).map((t) => t.trim());
    const header = cells.findIndex((t) =>
      /^(due( date| time)?|deadline|closes?|end date)( & time)?$/i.test(t),
    );
    if (header >= 0 && cells.length > 1) {
      due = header;
      release = cells.findIndex((t) =>
        /^(assigned|release|open|start|available|posted)( date|s)?$/i.test(t),
      );
      name = Math.max(
        0,
        cells.findIndex((t) =>
          /^(assignment|item|event|title|name|assessment)$/i.test(t),
        ),
      );
      continue;
    }
    if (/\b(tba|tbd|tentative|postponed|cancelled|canceled)\b/i.test(s))
      continue;
    let title = cells[name],
      date = cells[due],
      start = cells[release];
    if (due < 0 || cells.length === 1) {
      const m = s.match(
        /^(.+?)\s*(?:\bdue(?: date)?\b|\bdeadline\b|\bcloses\b)\s*[:–-]?\s*(.+)$/i,
      );
      if (m) {
        title = m[1];
        date = m[2];
        const split = title.split(
          /\b(?:released?|opens?|assigned|available)\b/i,
        );
        title = split[0];
        start = split[1];
      } else if (
        !/\b(?:open|available|release|posted|assigned|starts?)\w*\b/i.test(s)
      ) {
        title = s.split(
          /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d|20\d\d[-/]/i,
        )[0];
        date = s.slice(title.length);
      } else continue;
    }
    if (
      !date ||
      !title ||
      !/(assignment|quiz|lab|midterm|test|final|exam|homework|problem set)/i.test(
        title,
      )
    )
      continue;
    title = title
      .replace(new RegExp(courses[current], "ig"), "")
      .replace(/[\s:|–-]+$/, "")
      .trim();
    function readDate(t: string) {
      if (
        (
          t.match(
            /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d|20\d\d[-/]/gi,
          ) || []
        ).length !== 1 ||
        /\b(?:PST|PDT|UTC|GMT)\b/i.test(t)
      )
        return;
      const v = t
        .replace(/\b(noon|midnight)\b/gi, (m) =>
          m.toLowerCase() === "noon" ? "12:00 pm" : "12:00 am",
        )
        .replace(
          /\b(\d{1,2})\s*([ap]\.?m\.?)\b(?!:)/gi,
          (all, h, am, offset) =>
            t[offset - 1] === ":" ? all : h + ":00 " + am,
        );
      const parsed = parseLines(
        "Assignment due " + v,
        "ChildsMath",
        current,
        p,
      )[0];
      if (!parsed || !inTerm(p, parsed.date)) return;
      const day = t.match(
        /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(\d{1,2})/i,
      )?.[1];
      if (day && +day !== +parsed.date.slice(-2)) return;
      return parsed;
    }
    const d = readDate(date),
      a = start ? readDate(start) : undefined;
    if (!d || (start && !a)) continue;
    const type = /midterm/i.test(title)
      ? "Midterm"
      : /final/i.test(title)
        ? "Final"
        : /quiz|test|exam/i.test(title)
          ? "Test"
          : "Assignment";
    try {
      const entry = row(
        {
          course: courses[current],
          title,
          type,
          sourceId: clean(title),
          date: d.date,
          time: d.time,
          assigned: a?.date,
        },
        [courses[current]],
        p,
      );
      out.push({ ...entry, external: textKey(entry) });
    } catch {}
    if (out.length === 100) break;
  }
  return out;
}
