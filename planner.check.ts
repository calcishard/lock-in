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

// "weekly quiz" isn't an id. three weeks, three quizzes.
const quizzes = ["10", "17", "24"].map((day, index) =>
  normalize(
    {
      course: a.course,
      source: "Avenue",
      type: "Test",
      title: "Weekly quiz",
      sourceId: "quiz" + index,
      date: "2030-10-" + day,
    },
    profile,
  ),
);
const weekly = merge(data, quizzes);
assert.equal(weekly.added, 3);
assert.equal(weekly.updated, 0);
assert.deepEqual(merge(weekly.data, [...quizzes].reverse()).data, weekly.data);
const moved = merge(weekly.data, [
  { ...quizzes[1], title: "Quiz extended", date: quizzes[0].date },
]);
assert.equal(moved.updated, 1);
assert.deepEqual(
  moved.data.items.map((q) => [q.id, q.date, q.title]),
  [
    [quizzes[0].id, "2030-10-10", "Weekly quiz"],
    [quizzes[1].id, "2030-10-10", "Quiz extended"],
    [quizzes[2].id, "2030-10-24", "Weekly quiz"],
  ],
);
const otherLab = normalize(
  { ...a, source: "Avenue", sourceId: "lab2" },
  profile,
);
const labs = merge(data, [item, otherLab]).data;
assert.equal(labs.items.length, 2);
assert.equal(
  merge(labs, [{ ...otherLab, date: "2030-10-19" }]).data.items[0].date,
  a.date,
);
const retired = { ...data, items: [item], skipIds: [otherLab.external!] };
assert.equal(merge(retired, [otherLab]).updated, 0);
assert.equal(merge(retired, [otherLab]).added, 0);
const slides = [1, 2].map((week) =>
  normalize(
    {
      course: a.course,
      source: "Avenue",
      type: "Material",
      title: "Lecture slides",
      sourceId: "slides" + week,
      url: "https://example.org/week" + week,
    },
    profile,
  ),
);
assert.deepEqual(
  merge(data, slides).data.items.map((i) => i.url),
  slides.map((i) => i.url),
);
const pasted = parseLines(
  "Weekly quiz due Oct 10\nWeekly quiz due Oct 17\nSlides https://example.org/1\nSlides https://example.org/2",
  "Avenue",
  1,
  profile,
);
const fromText = merge(data, pasted, true);
assert.equal(fromText.added, 4);
assert.deepEqual(merge(fromText.data, pasted, true).data, fromText.data);
assert.equal(merge(fromText.data, quizzes).added, 1);
assert.equal(merge(weekly.data, pasted).added, 2);
assert.equal(
  merge(weekly.data, pasted).data.items[0].external,
  quizzes[0].external,
);
const portalRows = parseImportantDates(
  "Assignment\tDue Date\nHomework\tOct 10\nHomework\tOct 17",
  1,
  profile,
);
assert.equal(merge(data, portalRows, true).added, 2);
const portal = ingestChilds(data, {
  ...args,
  items: [a, { ...a, sourceId: "assignment2", date: "2030-10-19" }],
});
assert.equal(portal.status.added, 2);
assert.equal(ingestChilds(merge(data, [item]).data, args).data.items.length, 1);

const calendarQuizzes = await parseCalendar(
  [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "BEGIN:VEVENT",
    "UID:weekly",
    "SUMMARY:CHEM 1A03 Weekly quiz",
    "DTSTART:20301010T130000Z",
    "DTEND:20301010T140000Z",
    "RRULE:FREQ=WEEKLY;COUNT=3",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n"),
  "Avenue",
  -2,
  profile,
);
assert.equal(merge(data, calendarQuizzes).added, 3);
const feed = calendarQuizzes.map((q) => ({
  ...q,
  external: "Avenue|" + q.external,
}));
assert.equal(merge(merge(data, calendarQuizzes).data, feed).added, 0);

const earlierManual = {
  ...quizzes[0],
  id: "manual",
  external: undefined,
  source: "",
};
const tracked = {
  ...quizzes[1],
  status: "Reviewing",
  done: 45,
  notes: "keep me",
};
const prioritised = merge({ ...data, items: [earlierManual, tracked] }, [
  { ...quizzes[1], date: earlierManual.date },
]);
assert.deepEqual(prioritised.data.items[0], earlierManual);
assert.deepEqual(prioritised.data.items[1], {
  ...tracked,
  date: earlierManual.date,
});
const completed = { ...item, status: "Completed" };
const finished = merge({ ...data, items: [completed] }, [
  { ...item, date: "2030-11-20" },
  otherLab,
]);
assert.equal(finished.added, 1);
assert.deepEqual(finished.data.items[0], completed);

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
