import { codes, profileSchema } from "../profile";
import { childTypes, outcomes, childKey, ingestChilds } from "../childsmath";
import { owner, load, write, json, secret, keep } from "../store";
import {
  configure,
  todayISO,
  add,
  stats,
  isWork,
  type Question,
  slots,
} from "../model";
import { merge, normalize } from "../imports";
import { refreshAll } from "../feeds";
import { digest } from "../push";
export const dynamic = "force-dynamic";
const s = { type: "string" },
  course = {
    type: "string",
    description: "Exact subject and number returned by read_planner",
  };
const obj = (properties: Record<string, unknown>, required: string[] = []) => ({
  type: "object",
  properties,
  required,
  additionalProperties: false,
});
const tools = [
  {
    name: "configure_planner",
    description:
      "First setup only. Use the student’s confirmed term dates, inclusive class and exam end dates, and confirmed course codes. Later edits are in Settings. No student identifiers.",
    inputSchema: obj(
      {
        term: s,
        start: s,
        classesEnd: s,
        end: s,
        goal: { type: "integer", minimum: 5, maximum: 180 },
        courses: {
          type: "array",
          minItems: 1,
          maxItems: 12,
          items: obj({ code: s, title: s }, ["code"]),
        },
        breaks: {
          type: "array",
          items: obj({ start: s, end: s }, ["start", "end"]),
        },
        dates: {
          type: "array",
          items: obj({ date: s, title: s }, ["date", "title"]),
        },
      },
      ["term", "start", "classesEnd", "end", "courses"],
    ),
  },
  {
    name: "sync_childsmath",
    description:
      "Record one read-only ChildsMath portal check for the configured term. Read the signed-in course list, Important Dates, assignment list, announcements and materials first. Pass checkedCourses and confirmed items across all matching courses. Use stable sourceId e.g. assignment1 without dates, Toronto YYYY-MM-DD and HH:mm. Skip tentative dates, grades, student details and session links. Send empty arrays with sign_in, unavailable or no_courses. Only use no_courses after seeing the signed-in course list. Use partial for incomplete checks. No deletion or submission.",
    inputSchema: obj(
      {
        outcome: { type: "string", enum: outcomes },
        checkedCourses: { type: "array", items: course, maxItems: 12 },
        items: {
          type: "array",
          maxItems: 100,
          items: obj(
            {
              course,
              title: s,
              sourceId: s,
              type: { type: "string", enum: childTypes },
              date: s,
              time: s,
              assigned: s,
              weight: s,
              url: s,
              notes: s,
            },
            ["course", "title", "type", "sourceId"],
          ),
        },
      },
      ["outcome", "checkedCourses", "items"],
    ),
  },
  {
    name: "refresh_calendars",
    description:
      "Refresh calendar subscriptions already authorized by the owner. Returns counts only. No subscription URL is exposed.",
    inputSchema: obj({}),
  },
  {
    name: "read_planner",
    description:
      "Read Lock In schedule, course material index, progress and upcoming work. Excludes GPS, credentials and personal notes.",
    annotations: { readOnlyHint: true },
    inputSchema: obj({ course, from: s }),
  },
  {
    name: "sync_course",
    description:
      "Merge verified coursework for the configured term from a single course. Use a stable sourceId to update due dates. Toronto dates YYYY-MM-DD, 24-hour HH:mm. Never guess dates. Does not change grades, check-ins or completed work.",
    inputSchema: obj(
      {
        course,
        items: {
          type: "array",
          maxItems: 100,
          items: obj(
            {
              title: s,
              type: {
                type: "string",
                enum: [
                  "Assignment",
                  "Midterm",
                  "Test",
                  "Final",
                  "Material",
                  "Syllabus",
                  "Requirement",
                  "Class",
                ],
              },
              source: {
                type: "string",
                enum: ["Avenue", "ChildsMath", "SimpleSyllabus", "Mosaic"],
              },
              sourceId: s,
              date: s,
              assigned: s,
              time: s,
              end: s,
              weight: s,
              url: s,
              room: s,
              notes: s,
            },
            ["title", "type", "source", "sourceId"],
          ),
        },
      },
      ["course", "items"],
    ),
  },
  {
    name: "save_practice_exam",
    description:
      "Save new original multiple-choice questions generated from authorized course materials. Specify a zero-based correct option and an explanation. Never copy an actual test.",
    inputSchema: obj(
      {
        course,
        examId: {
          type: "string",
          description: "Planner item ID for one-time exam practice",
        },
        questions: {
          type: "array",
          maxItems: 30,
          items: obj(
            {
              q: s,
              options: { type: "array", items: s },
              correct: { type: "integer" },
              why: s,
              topic: s,
            },
            ["q", "options", "correct", "why"],
          ),
        },
      },
      ["course", "questions"],
    ),
  },
  {
    name: "send_daily_brief",
    description:
      "Send a once-daily class and deadline summary to opted-in Lock In devices at the scheduled morning update.",
    inputSchema: obj({}),
  },
];
export async function POST(req: Request) {
  const { method, params, id } = (await req.json()) as any;
  const reply = (result: unknown) => json({ id, jsonrpc: "2.0", result });
  if (method === "server/discover")
    return reply({
      supportedVersions: ["2026-07-28"],
      capabilities: { tools: {} },
    });
  if (method === "initialize")
    return reply({
      protocolVersion: params.protocolVersion,
      serverInfo: { name: "Lock In", version: "2.0" },
      capabilities: { tools: {} },
    });
  if (method === "tools/list") return reply({ tools });
  if (method === "ping") return reply({});
  if (method?.startsWith("notifications/"))
    return new Response(null, { status: 202 });
  if (method !== "tools/call")
    return json({
      id,
      jsonrpc: "2.0",
      error: { code: -32601, message: "Method not found" },
    });
  const respond = (value: unknown, isError = false) =>
    reply({
      content: [{ type: "text", text: JSON.stringify(value) }],
      isError,
    });
  try {
    const user = await owner();
    if (!user) return respond("Sign in to your private planner.", true);
    const { data, revision } = await load(user),
      courses = codes(data.profile),
      args = params.arguments || {},
      c = courses.indexOf(args.course);
    if (params.name === "configure_planner") {
      if (courses.length)
        return respond("Already configured. Use Settings for changes.", true);
      const profile = profileSchema.parse({ ...args, displayName: "" });
      const saved = await write(user, revision, configure(data, profile));
      if (!saved) throw Error("Concurrent change. Re-read and retry.");
      return respond({ ...saved, courses: codes(profile) });
    }
    if (params.name === "read_planner") {
      if (args.course && c < 0) throw Error("Unknown course");

      const d = args.from || todayISO();
      const list = data.items.filter(
        (i) =>
          i.type !== "Note" &&
          (c < 0 || i.c === c) &&
          (i.type === "Class" ? i.date >= d && i.date <= add(d, 6) : true),
      );
      const { term, start, classesEnd, end, goal, breaks, dates } =
        data.profile;
      return respond({
        revision,
        courses,
        configured: !!courses.length,
        term,
        start,
        classesEnd,
        end,
        goal,
        breaks,
        dates,
        practiceFor: data.practiceFor || [],
        lastImport: data.sync,
        childsMath: await secret(childKey(user)),
        day: d,
        times: slots(data, d),
        logs: courses.map((course, c) => ({
          course,
          minutes: data.logs[d + "-" + c]?.mins || 0,
        })),
        streak: stats(data, todayISO()).streak,
        items: list.slice(-350).map((i) => ({
          id: i.id,
          course: courses[i.c],
          title: i.title,
          type: i.type,
          date: i.date,
          time: i.time,
          end: i.end,
          room: i.room,
          status: i.status,
          source: i.source,
          assigned: i.assigned || undefined,
          ...(i.imported && i.external?.startsWith(i.source + "|" + i.c + "|")
            ? { sourceId: i.external?.split("|").at(-1) }
            : {}),
          hasLink: !!i.url,
          weight: i.weight,
        })),
      });
    }
    if (!courses.length) return respond("Configure the planner first.", true);
    if (params.name === "refresh_calendars")
      return respond(await refreshAll(user));
    if (params.name === "send_daily_brief")
      return respond(await digest(user, data));
    if (params.name === "sync_childsmath") {
      const key = childKey(user);
      const result = ingestChilds(data, args, await secret(key));
      let rev = revision;
      if (result.status.added + result.status.updated) {
        const saved = await write(user, revision, result.data);
        if (!saved) throw Error("Concurrent change. Re-read and retry.");
        rev = saved.revision;
      }
      await keep(key, result.status);
      return respond({ revision: rev, childsMath: result.status });
    }
    if (c < 0) return respond("Unknown course", true);
    if (params.name === "sync_course") {
      if (!Array.isArray(args.items) || args.items.length > 100)
        throw Error("Invalid batch");
      const rows = args.items.map((x: any) =>
        normalize({ ...x, course: args.course }, data.profile),
      );
      const result = merge(data, rows);
      if (result.added + result.updated === 0)
        return respond({ added: 0, updated: 0, revision });
      result.data.sync = new Date().toISOString();
      const saved = await write(user, revision, result.data);
      if (!saved) throw Error("Concurrent change. Re-read and retry.");
      return respond({
        ...saved,
        added: result.added,
        updated: result.updated,
      });
    }
    if (params.name === "save_practice_exam") {
      if (args.examId) {
        if (
          !data.items.some(
            (i) =>
              i.id === args.examId &&
              i.c === c &&
              ["Test", "Midterm", "Final"].includes(i.type),
          )
        )
          throw Error("Unknown exam");
        if (data.practiceFor?.includes(args.examId))
          return respond({ saved: 0, alreadySaved: true });
        data.practiceFor = [...(data.practiceFor || []), args.examId];
      }
      const qs: Question[] = args.questions.map((x: any) => ({
        c,
        q: String(x.q).slice(0, 1500),
        why: String(x.why).slice(0, 1500),
        options: x.options.map((v: string) => String(v).slice(0, 600)),
        correct: x.correct,
        topic: String(x.topic || "Course review").slice(0, 100),
      }));
      if (
        !qs.length ||
        qs.length > 30 ||
        qs.some(
          (x) =>
            !x.q ||
            !x.why ||
            x.options.length < 2 ||
            x.options.length > 6 ||
            !Number.isInteger(x.correct) ||
            !x.options[x.correct],
        )
      )
        throw Error("Invalid questions");
      data.practice = [
        ...(data.practice || []).filter(
          (x) => !qs.some((y) => x.q === y.q && x.c === y.c),
        ),
        ...qs,
      ].slice(-200);
      if (!(await write(user, revision, data)))
        throw Error("Re-read and retry");
      return respond({ saved: qs.length });
    }
    return respond("Unknown tool", true);
  } catch (e) {
    return respond(e instanceof Error ? e.message : "Update failed", true);
  }
}
