import { z } from "zod";

export const iso = z.string().date();
const field = z.string().trim().min(1).max(100);
export const courseCode = z
  .string()
  .trim()
  .toUpperCase()
  .transform((v) => v.replace(/\s+/g, " "))
  .pipe(
    z
      .string()
      .regex(
        /^[A-Z][A-Z0-9&-]{0,19} [0-9][A-Z][A-Z0-9]{1,3}\d$/,
        "Use a subject and course number, e.g. BIOLOGY 1A03.",
      ),
  );
export const profileSchema = z
  .object({
    term: field,
    start: iso,
    classesEnd: iso,
    end: iso,
    displayName: z.string().trim().max(40).default(""),
    goal: z.number().int().min(5).max(180).default(60),
    courses: z
      .array(
        z.object({
          code: courseCode,
          title: z.string().trim().max(120).default(""),
        }),
      )
      .min(1)
      .max(12),
    breaks: z
      .array(z.object({ start: iso, end: iso }))
      .max(50)
      .default([]),
    dates: z
      .array(z.object({ date: iso, title: field }))
      .max(80)
      .default([]),
  })
  .superRefine((p, ctx) => {
    function issue(message: string) {
      ctx.addIssue({ code: "custom", message });
    }
    if (
      p.start > p.classesEnd ||
      p.classesEnd > p.end ||
      Date.parse(p.end) - Date.parse(p.start) > 366 * 86400000
    )
      issue(
        "Check the order of your dates. Keep each planner within one academic year.",
      );
    if (new Set(p.courses.map((c) => c.code)).size !== p.courses.length)
      issue("Each course only needs to appear once.");
    if (
      p.breaks.some(
        (b) => b.start > b.end || b.start < p.start || b.end > p.end,
      )
    )
      issue("Choose a valid break within the term.");
    if (p.dates.some((d) => d.date < p.start || d.date > p.end))
      issue("Choose key dates within the term.");
    if ((p.goal + 10) * p.courses.length > 1020)
      issue(
        "Shorten the daily goal so every course fits between 7 am and midnight.",
      );
  });
export type Profile = z.infer<typeof profileSchema>;
export const blank: Profile = {
  term: "",
  start: "",
  classesEnd: "",
  end: "",
  displayName: "",
  goal: 60,
  courses: [],
  breaks: [],
  dates: [],
};
export const codes = (p: Profile) => p.courses.map((c) => c.code);
export function defaultTimes(p: Profile) {
  const gap = p.goal + 10;
  const first = Math.min(540, 1440 - p.courses.length * gap);
  return p.courses.map((_, i) => {
    const mins = first + i * gap;
    return [Math.floor(mins / 60), mins % 60]
      .map((t) => String(t).padStart(2, "0"))
      .join(":");
  });
}
export function inTerm(p: Profile, date: string) {
  return iso.safeParse(date).success && date >= p.start && date <= p.end;
}
export function skipped(p: Profile, d: string) {
  return (
    d < p.start ||
    d > p.classesEnd ||
    p.breaks.some((b) => b.start <= d && d <= b.end)
  );
}
export function wrongTerm(p: Profile, s: string) {
  const label = p.term.toLowerCase();
  const season = label.match(/fall|winter|spring|summer/)?.[0];
  const year = label.match(/20\d{2}/)?.[0];
  if (!season || !year) return false;
  return [
    ...s
      .toLowerCase()
      .matchAll(/\b(fall|winter|spring|summer|[fws])\s*(?:20)?(\d\d)\b/g),
  ].some(
    ([, term, y]) =>
      y !== year.slice(2) || !(term === season || term === season[0]),
  );
}
