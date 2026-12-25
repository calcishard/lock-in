import { codes, skipped, inTerm, wrongTerm, type Profile } from "./profile";
import {
  isWork,
  newItem,
  todayISO,
  torontoTime,
  add,
  type Item,
  type Data,
} from "./model";

// two departments can use the same course number. pls don't guess which one.
export function findCourse(s: string, p: Profile, fallback = -1) {
  if (wrongTerm(p, s)) return -1;
  const catalog = codes(p);
  const matches = new Set<number>();
  const text = s
    .replace(/https?:\/\/\S+/gi, "")
    .toUpperCase()
    .replace(/\b(\d{1,2})(ST|ND|RD|TH|AM|PM)\b/g, "$1")
    .replace(/_/g, " ");
  const exact = [
    ...text.matchAll(/\b([A-Z][A-Z0-9&-]{0,19})\s*(\d[A-Z][A-Z0-9]{1,3}\d)\b/g),
  ];
  for (const [, subject, num] of exact) {
    if (
      [
        "ASSIGNMENT",
        "LAB",
        "QUIZ",
        "TEST",
        "EXAM",
        "COURSE",
        "LECTURE",
        "TUTORIAL",
        "FOR",
        "DUE",
        "MIDTERM",
        "WEEK",
        "IN",
        "THE",
        "AT",
        "ON",
        "SECTION",
      ].includes(subject)
    )
      continue;
    matches.add(catalog.indexOf(subject + " " + num));
  }
  if (matches.size > 1 || matches.has(-1)) return -1;
  for (const [, num] of text.matchAll(/\b(\d[A-Z][A-Z0-9]{1,3}\d)\b/g)) {
    const found = catalog.filter((c) => c.endsWith(" " + num));
    if ([...matches].some((i) => catalog[i]?.endsWith(" " + num))) continue;
    if (found.length !== 1) return -1;
    matches.add(catalog.indexOf(found[0]));
  }
  return matches.size === 1 ? [...matches][0] : matches.size ? -1 : fallback;
}
const months = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
function parseDate(raw: string, p: Profile) {
  const parts = raw.match(/^(20\d\d)[-/](\d{1,2})[-/](\d{1,2})$/);
  const words = raw.match(
    /^([a-z]+)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(20\d\d))?$/i,
  );
  if (!parts && !words) return "";
  const month = parts
    ? +parts[2]
    : 1 + months.indexOf(words![1].slice(0, 3).toLowerCase());
  const day = parts ? +parts[3] : +words![2];
  const year = parts?.[1] || words?.[3];
  const years = year
    ? [year]
    : [...new Set([p.start.slice(0, 4), p.end.slice(0, 4)])];
  const valid = years
    .map((y) =>
      [y, String(month).padStart(2, "0"), String(day).padStart(2, "0")].join(
        "-",
      ),
    )
    .filter((d) => inTerm(p, d));
  return valid.length === 1 ? valid[0] : "";
}
export const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
// Pasted text has no upstream ID. Keep separate occurrences and links apart.
export function textKey(i: Item) {
  return (
    "text:" +
    JSON.stringify([
      i.source,
      i.c,
      i.type,
      clean(i.title),
      i.date,
      i.time,
      i.url,
    ])
  );
}

enum Identity {
  Manual,
  Text,
  Calendar,
  Portal,
}

function identity(i: Item) {
  const key = i.external;
  if (!key) return Identity.Manual;
  if (
    key.startsWith("text:") ||
    key === i.source + ":" + i.c + ":" + clean(i.title)
  )
    return Identity.Text; // Includes older title-only text imports.
  if (key.startsWith(i.source + "|" + i.c + "|")) return Identity.Portal;
  return Identity.Calendar;
}

// Calendar subscriptions prefix the same UID found in a downloaded .ics.
function calendarUID(i: Item) {
  const prefix = i.source + "|";
  return i.external?.startsWith(prefix)
    ? i.external.slice(prefix.length)
    : i.external;
}

function sameOccurrence(a: Item, b: Item) {
  if (!clean(a.title) || clean(a.title) !== clean(b.title)) return false;
  if (a.date !== b.date || (a.time && b.time && a.time !== b.time))
    return false;
  if (a.url && b.url && a.url !== b.url) return false;
  if (a.type === "Class") return !!a.time && a.time === b.time;
  return !!a.date || (!!a.url && a.url === b.url);
}

function matchImport(items: Item[], incoming: Item) {
  const rank = identity(incoming);
  let candidate = -1;
  let ambiguous = false;
  for (let n = 0; n < items.length; n++) {
    const old = items[n];
    if (old.c !== incoming.c || old.type !== incoming.type) continue;

    // Keep looking for an exact ID even if an earlier row looks identical.
    if (incoming.external && old.source === incoming.source) {
      if (old.external === incoming.external) return { index: n, exact: true };
      if (rank >= Identity.Calendar && rank === identity(old)) {
        if (
          rank === Identity.Calendar &&
          calendarUID(old) === calendarUID(incoming)
        )
          return { index: n, exact: true };
        // Two IDs from one provider can share a title, date and time.
        continue;
      }
    }
    if (!sameOccurrence(old, incoming)) continue;
    if (candidate !== -1) ambiguous = true;
    candidate = n;
  }
  // Preserve a new ID, but don't guess which row a pasted line should update.
  if (ambiguous && rank < Identity.Calendar) return null;
  return { index: ambiguous ? -1 : candidate, exact: false };
}

export function merge(
  data: Data,
  input: Item[],
  force = false,
  catalog = codes(data.profile),
) {
  const items = [...data.items];
  let added = 0,
    updated = 0;
  for (const i of input) {
    if (
      i.c < 0 ||
      !catalog[i.c] ||
      !i.title ||
      !i.type ||
      (isWork(i.type) && !i.date)
    )
      continue;
    if (!force && i.external && data.skipIds?.includes(i.external)) continue;
    const match = matchImport(items, i);
    if (!match) continue;
    const { index, exact } = match;
    if (index < 0) {
      items.push({ ...i, imported: true });
      added++;
      continue;
    }
    const old = items[index];
    if (old.status === "Attended" || old.status === "Completed") continue;
    // A pasted row or a secondary feed mustn't steal a verified source ID.
    const adopt = identity(i) > identity(old);
    const next = {
      ...old,
      ...(exact ? { title: i.title } : {}),
      ...(adopt ? { source: i.source } : {}),
      date: i.date || old.date,
      time: i.time || (i.date && i.date !== old.date ? "" : old.time),
      end: i.end || old.end,
      room: i.room || old.room,
      url: i.url || old.url,
      weight: i.weight || old.weight,
      notes: old.notes || i.notes,
      external: adopt ? i.external : old.external,
      assigned: i.sourceKey ? i.assigned : old.assigned,
      ...(i.sourceKey ? { sourceKey: i.sourceKey } : {}),
    };
    if (JSON.stringify(next) !== JSON.stringify(old)) {
      items[index] = next;
      updated++;
    }
  }
  return { data: { ...data, items }, added, updated };
}
function classify(s: string, hasDate: boolean) {
  return !hasDate
    ? "Requirement"
    : /mid.?term/i.test(s)
      ? "Midterm"
      : /final\s*(exam|test)|^final\b/i.test(s)
        ? "Final"
        : /\b(quiz|test|exam)\b/i.test(s)
          ? "Test"
          : "Assignment";
}
const validDate = (d: string) =>
  !!d &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().slice(0, 10) === d;
export function parseLines(
  text: string,
  source: string,
  c: number,
  p: Profile,
) {
  const results: Item[] = [];
  let selected = c;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw
      .replace(/([ap])\.m\./gi, "$1m")
      .replace(/\s+/g, " ")
      .trim();
    if (
      !line ||
      /\b(estimated|tentative|postponed|cancelled|canceled|tba|tbd)\b/i.test(
        line,
      )
    )
      continue;
    const which = findCourse(line, p, selected);
    if (which < 0) {
      selected = -1;
      continue;
    }
    if (line.length < 65 && findCourse(line, p) >= 0) selected = which;
    const url = line.match(/https?:\/\/[^\s\])]+/i)?.[0] || "";
    const body = line.replace(url, "");
    const match = body.match(
      /\b(?:20\d\d[-/]\d{1,2}[-/]\d{1,2}|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+20\d\d)?)\b/i,
    )?.[0];
    const weight = body.match(/(\d+(?:\.\d+)?)\s*%/)?.[1] || "";
    if (!match && !weight && !url) continue;
    if (match && /\b(assigned|opens?|released?|available)\b/i.test(body))
      continue;
    const date = match ? parseDate(match, p) : "";
    if (match && !date) continue;
    const hm = body.match(/\b(\d{1,2}):(\d\d)\s*(am|pm)?\b/i);
    const time = hm
      ? String(
          hm[3] ? (+hm[1] % 12) + (/p/i.test(hm[3]) ? 12 : 0) : +hm[1],
        ).padStart(2, "0") +
        ":" +
        hm[2]
      : "";
    const title =
      body
        .replace(
          new RegExp(p.courses[which].code.replace(" ", "\\s*"), "ig"),
          "",
        )
        .replace(match || "", "")
        .replace(hm?.[0] || "", "")
        .replace(/\d+(?:\.\d+)?\s*%/, "")
        .replace(/\b(?:due|at|on|by)\b/gi, "")
        .replace(/^[\s:•\-|]+|[\s:•\-|,]+$/g, "")
        .trim()
        .slice(0, 160) || url;
    const type =
      !date && url
        ? /syllabus|outline/i.test(line)
          ? "Syllabus"
          : "Material"
        : classify(title, !!date);
    if (
      !title ||
      +weight > 100 ||
      (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))
    )
      continue;
    const entry = {
      ...newItem(type, which, todayISO()),
      assigned: "",
      id: crypto.randomUUID(),
      source,
      title,
      time,
      date,
      url,
      weight,
      notes: line.slice(0, 400),
    };
    results.push({ ...entry, external: textKey(entry) });
    if (results.length >= 200) break;
  }
  return results;
}
export async function parseCalendar(
  text: string,
  source: string,
  c: number,
  p: Profile,
) {
  const { default: ICAL } = await import("ical.js");
  const root = new ICAL.Component(ICAL.parse(text));
  const out: Item[] = [];
  for (const component of root.getAllSubcomponents("vevent")) {
    const ev = new ICAL.Event(component);
    if (
      ev.isRecurrenceException() ||
      component.getFirstPropertyValue("status") === "CANCELLED"
    )
      continue;
    const title = ev.summary || "Event",
      which = findCourse(
        title,
        p,
        findCourse(
          (ev.description || "").slice(0, 320),
          p,
          source === "Mosaic" ? -1 : c,
        ),
      );
    if (
      which < 0 ||
      /\b(estimated|tentative|postponed|cancelled|canceled|tba|tbd)\b/i.test(
        title,
      )
    )
      continue;
    if (
      c === -2 &&
      source !== "Mosaic" &&
      !/due|deadline|assignment|quiz|exam|midterm|test|submit|closes/i.test(
        title,
      )
    )
      continue;
    const asClass =
      source === "Mosaic" &&
      !/\b(exam|test|midterm|quiz|assignment|due)\b/i.test(title);
    const iter = ev.iterator();
    const format = (t: any) => {
      const utc = t.zone?.tzid === "UTC";
      const js = t.toJSDate();
      const date = utc
        ? new Intl.DateTimeFormat("sv-SE", {
            timeZone: "America/Toronto",
          }).format(js)
        : t.toString().slice(0, 10);
      return {
        date,
        time: t.isDate
          ? ""
          : utc
            ? torontoTime(js)
            : t.toString().slice(11, 16),
      };
    };
    for (let n = 0; n < 500; n++) {
      const at = iter.next();
      if (!at) break;
      const instance = ev.getOccurrenceDetails(at);
      const { date, time } = format(instance.startDate),
        end = format(instance.endDate).time;
      if (date > p.end) break;
      if (
        date < p.start ||
        (asClass && (skipped(p, date) || !time || !end || end <= time))
      )
        continue;
      const type = asClass ? "Class" : classify(title, true);
      out.push({
        ...newItem(type, which, todayISO()),
        assigned: "",
        id: crypto.randomUUID(),
        title,
        type,
        source,
        date,
        time,
        end,
        room: ev.location || "",
        group:
          source === "Mosaic"
            ? "calendar-" + which + "-" + clean(title)
            : undefined,
        external: ev.uid ? ev.uid + (ev.isRecurring() ? date : "") : undefined,
        url: String(component.getFirstPropertyValue("url") || "").replace(
          /^(?!https?:\/\/).*/i,
          "",
        ),
        notes: (ev.description || "").slice(0, 500),
      });
      if (out.length >= 450) return out;
    }
  }
  return out;
}
export async function extractFile(file: File) {
  if (file.size > 15000000) throw Error("Choose a file under 15 MB.");
  if (!/\.pdf$/i.test(file.name)) return file.text();
  const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdf.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const doc = await pdf.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    isEvalSupported: false,
  }).promise;
  let output = "";
  try {
    for (let p = 1; p <= Math.min(doc.numPages, 60); p++) {
      const text = await (await doc.getPage(p)).getTextContent();
      for (const t of text.items)
        if ("str" in t) output += t.str + (t.hasEOL ? "\n" : " ");
      output += "\n";
    }
  } finally {
    await doc.destroy();
  }
  return output;
}
export function normalize(x: any, p: Profile) {
  const catalog = codes(p);
  const c = catalog.indexOf(x.course),
    type = x.type;
  if (
    c < 0 ||
    ![
      "Assignment",
      "Test",
      "Midterm",
      "Final",
      "Class",
      "Material",
      "Requirement",
      "Syllabus",
    ].includes(type) ||
    /\b(tentative|tba|tbd|cancelled|canceled|postponed|estimated)\b/i.test(
      x.title,
    ) ||
    !x.title?.trim() ||
    findCourse(x.title, p, c) !== c ||
    !["Avenue", "Mosaic", "ChildsMath", "SimpleSyllabus"].includes(x.source) ||
    !/^[a-z0-9_.:-]{1,120}$/i.test(x.sourceId || "")
  )
    throw Error("Choose a configured course and a valid title and type.");
  const d = x.date || "";
  if (
    (d || isWork(type) || type === "Class") &&
    (!inTerm(p, d) || (type === "Class" && skipped(p, d)))
  )
    throw Error("Provide a confirmed date within this term.");
  if (
    [x.time, x.end].some((v) => v && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) ||
    (type === "Class" && (!x.time || !x.end || x.time >= x.end))
  )
    throw Error("Check time range.");

  if (x.url) {
    const link = new URL(x.url);
    if (
      link.protocol !== "https:" ||
      link.username ||
      link.password ||
      /token|session|signature|password|authorize|\/attempt|\/submit|[?&](key|sig|code|auth)=/i.test(
        link.href,
      )
    )
      throw Error("Use a permanent course link.");
  } else if (["Material", "Syllabus"].includes(type))
    throw Error("Missing material link");
  if (
    x.assigned &&
    (!validDate(x.assigned) ||
      (d && x.assigned > d) ||
      x.assigned < add(p.start, -60) ||
      x.assigned > p.end)
  )
    throw Error("Invalid release");
  const assigned = x.assigned || "";
  return {
    ...newItem(type, c, todayISO()),
    id: crypto.randomUUID(),
    c,
    title: x.title.slice(0, 160),
    source: x.source || "Avenue",
    date: d,
    assigned,
    sourceKey: x.assigned || "",
    time: x.time || "",
    end: x.end || "",
    room: x.room || "",
    ...(type === "Class"
      ? { group: "meeting-" + c + "-" + clean(x.title) }
      : {}),
    url: x.url || "",
    notes: (x.notes || "").slice(0, 1800),
    weight: +x.weight > 0 && +x.weight <= 100 ? String(x.weight) : "",
    external:
      x.source +
      "|" +
      c +
      "|" +
      (x.sourceId || clean(x.title)) +
      (type === "Class" ? d : ""),
  } as Item;
}
