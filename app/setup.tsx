"use client";
import { useState } from "react";
import { Plus, X } from "lucide-react";
import { profileSchema, type Profile } from "./profile";
import { configure, type Data } from "./model";

export function Setup({
  data,
  save,
}: {
  data: Data;
  save: (value: Data) => void;
}) {
  const count = data.profile.courses.length;
  const [draft, set] = useState<Profile>(() =>
    count
      ? data.profile
      : { ...data.profile, courses: [{ code: "", title: "" }] },
  );
  const [message, report] = useState("");
  function change(patch: Partial<Profile>) {
    set({ ...draft, ...patch });
    report("");
  }
  function submit(e: React.FormEvent) {
    e.preventDefault();
    const result = profileSchema.safeParse(draft);
    if (!result.success) {
      report(result.error.issues[0].message);
      return;
    }
    try {
      save(configure(data, result.data));
      set(result.data);
      report("Changes applied.");
    } catch (e) {
      report((e as Error).message);
    }
  }
  const { courses, dates, breaks } = draft;
  return (
    <section className="card settings-form">
      <header>
        <h2>{count ? "Term & courses" : "Set up your planner"}</h2>
      </header>
      <p className="hint">
        {count
          ? "Course codes stay fixed to keep your work attached to the right course. Date changes apply to future imports and new class series."
          : "Enter your McMaster term and courses. You can import a timetable and coursework after setup."}
      </p>
      <form onSubmit={submit}>
        <div className="pair">
          <label>
            Term
            <input
              required
              maxLength={100}
              placeholder="Fall 2028"
              value={draft.term}
              onChange={(e) => change({ term: e.target.value })}
            />
          </label>
          <label>
            Preferred name (optional)
            <input
              maxLength={40}
              autoComplete="given-name"
              value={draft.displayName}
              onChange={(e) => change({ displayName: e.target.value })}
            />
          </label>
          <label>
            First day of classes
            <input
              type="date"
              required
              value={draft.start}
              onChange={(e) => change({ start: e.target.value })}
            />
          </label>
          <label>
            Last day of classes
            <input
              type="date"
              required
              min={draft.start}
              value={draft.classesEnd}
              onChange={(e) => change({ classesEnd: e.target.value })}
            />
          </label>
          <label>
            End of exams
            <input
              type="date"
              required
              min={draft.classesEnd}
              value={draft.end}
              onChange={(e) => change({ end: e.target.value })}
            />
          </label>
          <label>
            Minutes per course daily
            <input
              type="number"
              min="5"
              max="180"
              required
              value={draft.goal || ""}
              onChange={(e) => change({ goal: Number(e.target.value) })}
            />
          </label>
        </div>
        <h2>Courses</h2>
        {courses.map((entry, i) => (
          <div className="config-row" key={i}>
            <label>
              Course code
              <input
                placeholder="BIOLOGY 1A03"
                required
                readOnly={i < count}
                value={entry.code}
                onChange={(e) =>
                  change({
                    courses: courses.map((c, j) =>
                      i === j ? { ...c, code: e.target.value } : c,
                    ),
                  })
                }
              />
            </label>
            <label>
              Title (optional)
              <input
                maxLength={120}
                value={entry.title}
                onChange={(e) =>
                  change({
                    courses: courses.map((c, j) =>
                      i === j ? { ...c, title: e.target.value } : c,
                    ),
                  })
                }
              />
            </label>
            {i >= count && courses.length > 1 && (
              <button
                type="button"
                aria-label="Remove course"
                className="icon"
                onClick={() =>
                  change({ courses: courses.filter((_, j) => i !== j) })
                }
              >
                <X size={18} />
              </button>
            )}
          </div>
        ))}
        {courses.length < 12 && (
          <button
            className="text"
            type="button"
            onClick={() =>
              change({ courses: [...courses, { code: "", title: "" }] })
            }
          >
            <Plus size={16} /> Add course
          </button>
        )}
        <details open={!!(breaks.length + dates.length)}>
          <summary>Breaks & key dates</summary>
          <p className="hint">
            Skip classes during breaks. Use the same date twice for a holiday.
            Key dates appear in Upcoming.
          </p>
          {breaks.map((b, i) => (
            <div className="config-row" key={i}>
              {(["start", "end"] as const).map((k) => (
                <label key={k}>
                  Break {k}
                  <input
                    type="date"
                    required
                    value={b[k]}
                    onChange={(e) =>
                      change({
                        breaks: breaks.map((v, j) =>
                          i === j ? { ...b, [k]: e.target.value } : v,
                        ),
                      })
                    }
                  />
                </label>
              ))}
              <button
                type="button"
                className="icon"
                aria-label="Remove break"
                onClick={() =>
                  change({ breaks: breaks.filter((_, j) => i !== j) })
                }
              >
                <X size={18} />
              </button>
            </div>
          ))}
          {dates.map((d, i) => (
            <div className="config-row" key={i}>
              <label>
                Date
                <input
                  required
                  type="date"
                  value={d.date}
                  onChange={(e) =>
                    change({
                      dates: dates.map((v, j) =>
                        i === j ? { ...v, date: e.target.value } : v,
                      ),
                    })
                  }
                />
              </label>
              <label>
                Event
                <input
                  required
                  value={d.title}
                  onChange={(e) =>
                    change({
                      dates: dates.map((v, j) =>
                        i === j ? { ...v, title: e.target.value } : v,
                      ),
                    })
                  }
                />
              </label>
              <button
                type="button"
                className="icon"
                aria-label="Remove date"
                onClick={() =>
                  change({ dates: dates.filter((_, j) => i !== j) })
                }
              >
                <X size={18} />
              </button>
            </div>
          ))}
          <div className="actions">
            <button
              type="button"
              className="ghost"
              onClick={() =>
                change({ breaks: [...breaks, { start: "", end: "" }] })
              }
            >
              Add break
            </button>
            <button
              type="button"
              className="ghost"
              onClick={() =>
                change({ dates: [...dates, { date: "", title: "" }] })
              }
            >
              Add key date
            </button>
          </div>
        </details>
        {message && <p role="status">{message}</p>}
        <button className="primary" type="submit">
          {count ? "Save changes" : "Create planner"}
        </button>
      </form>
    </section>
  );
}
