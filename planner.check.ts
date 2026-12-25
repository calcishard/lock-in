import assert from "node:assert/strict";
import { profileSchema, codes, skipped } from "./app/profile";
import {
  configure,
  empty,
  slots,
  stats,
  plan,
  newItem,
  marks,
} from "./app/model";
import {
  normalize,
  findCourse,
  parseCalendar,
  parseLines,
  merge,
} from "./app/imports";
import { ingestChilds, parseImportantDates } from "./app/childsmath";

assert.deepEqual(empty.profile.courses, []);
const profile = profileSchema.parse({
  term: "Fall 2030",
  start: "2030-09-01",
  classesEnd: "2030-12-05",
  end: "2030-12-21",
  goal: 45,
  courses: [
    "biology  1a03",
    "CHEM 1A03",
    "ART 2B03",
    "PHYSICS 2C03",
    "SOCIOL 2D03",
  ].map((code) => ({ code })),
  breaks: [{ start: "2030-10-14", end: "2030-10-20" }],
});
const data = configure(empty, profile);
assert.equal(data.times.length, 5);
assert.equal(empty.times.length, 0);
assert.equal(codes(profile)[0], "BIOLOGY 1A03");
assert.throws(() =>
  configure(data, { ...profile, courses: [...profile.courses].reverse() }),
);
assert.throws(() =>
  profileSchema.parse({
    ...profile,
    courses: [profile.courses[0], profile.courses[0]],
  }),
);
assert.equal(findCourse("Assignment 1A03", profile), -1);
assert.equal(findCourse("CHEM 1A03", profile), 1);
assert.equal(findCourse("BIOLOGY 1A03 W30", profile), -1);
assert.equal(findCourse("PSYCH 1A03", profile), -1);
assert.equal(findCourse("SOCIOL 2D03", profile), 4);
assert(skipped(profile, "2030-10-16"));
const a = {
  course: "CHEM 1A03",
  type: "Assignment",
  title: "Assignment 1",
  sourceId: "assignment1",
  date: "2030-10-10",
  assigned: "2030-10-01",
  time: "23:59",
};
const item = normalize({ ...a, source: "Avenue" }, profile);
assert.throws(() =>
  normalize({ ...a, source: "Avenue", date: "2031-10-07" }, profile),
);
assert.throws(() =>
  normalize({ ...a, source: "Avenue", title: "BIOLOGY 1A03 lab" }, profile),
);
assert.throws(() =>
  normalize(
    { ...a, source: "Avenue", url: "https://example.org/?token=bad" },
    profile,
  ),
);
assert.equal(merge(merge(data, [item]).data, [item]).updated, 0);
const args = { outcome: "checked", checkedCourses: [a.course], items: [a] };
const first = ingestChilds(data, args);
assert.equal(first.status.added, 1);
assert.equal(ingestChilds(first.data, args).status.updated, 0);
const change = ingestChilds(first.data, {
  ...args,
  items: [{ ...a, date: "2030-10-11" }],
});
assert.equal(change.status.updated, 1);
assert.equal(change.data.items.length, 1);
assert.equal(change.data.items[0].date, "2030-10-11");
assert.equal(
  ingestChilds(data, { ...args, items: [a, { ...a, date: "2030-11-02" }] })
    .status.skipped,
  2,
);
assert.equal(
  ingestChilds(data, { ...args, items: [{ ...a, course: "ART 2B03" }] }).status
    .outcome,
  "partial",
);
assert.throws(() => ingestChilds(data, { ...args, outcome: "sign_in" }));
assert.equal(
  parseLines("Quiz due Oct 1st 6:00 pm", "Avenue", 1, profile)[0]?.time,
  "18:00",
);
assert.equal(
  parseLines("Assignment due September 31", "Avenue", 0, profile).length,
  0,
);
const manual = parseImportantDates(
  "Assignment\tRelease Date\tDue Date\nAssignment 1\tOct 1\tOct 10, 2030 11:59 PM",
  1,
  profile,
);
assert.equal(manual[0]?.assigned, a.assigned);
assert.equal(manual[0]?.date, a.date);
assert.equal(manual[0]?.time, a.time);
const classes = await parseCalendar(
  [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "BEGIN:VEVENT",
    "UID:sample",
    "SUMMARY:ART 2B03 Lecture",
    "DTSTART:20301008T130000Z",
    "DTEND:20301008T140000Z",
    "RRULE:FREQ=WEEKLY;COUNT=3",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n"),
  "Mosaic",
  -2,
  profile,
);
assert.deepEqual(
  classes.map((c) => c.date),
  ["2030-10-08", "2030-10-22"],
);
assert.equal(slots({ ...data, items: classes }, classes[0].date)[0], "10:10");
assert.equal(
  stats(
    {
      ...data,
      logs: { "2030-10-01-0": { mins: 45, notes: "", reviewed: true } },
    },
    "2030-10-01",
  ).xp,
  12,
);
assert.equal(marks([{ ...item, score: "90", weight: "20" }], 1).gpa, 12);
const exam = { ...newItem("Midterm", 0, "2030-10-01"), date: "2030-10-05" };
assert.equal(plan(exam, exam.prep).first, 120);
assert.equal(plan({ ...exam, done: 240 }, exam.prep).first, 60);
console.log(
  "Setup, course matching, imports, calendar, goals, grades and exam pacing passed",
);
