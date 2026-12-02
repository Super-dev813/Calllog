import { useCallback, useEffect, useState } from "react";
import { ApiError, api } from "../client";
import { groupByDay, timeLabel } from "../dates";
import { FORMAT_LABELS, type Interview, type PublicUser } from "../shared/types";
import { InterviewSheet } from "./InterviewSheet";

interface Props {
  me: PublicUser;
  onSessionLost: () => void;
}

export function InterviewsView({ me, onSessionLost }: Props) {
  const [items, setItems] = useState<Interview[] | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Interview | "new" | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const handleError = useCallback(
    (e: unknown) => {
      if (e instanceof ApiError && e.status === 401) onSessionLost();
      else setError(e instanceof Error ? e.message : "Something went wrong.");
    },
    [onSessionLost],
  );

  const load = useCallback(
    (q: string) => {
      api
        .interviews(q)
        .then(({ interviews }) => {
          setItems(interviews);
          setError("");
        })
        .catch(handleError);
    },
    [handleError],
  );

  useEffect(() => {
    const timer = setTimeout(() => load(query.trim()), query ? 200 : 0);
    return () => clearTimeout(timer);
  }, [query, load]);

  async function remove(item: Interview) {
    if (!window.confirm(`Delete the ${item.company} interview? This can't be undone.`)) return;
    try {
      await api.deleteInterview(item.id);
      load(query.trim());
    } catch (e) {
      handleError(e);
    }
  }

  const groups = items ? groupByDay(items) : [];

  return (
    <>
      <section className="hero">
        <div>
          <h1>Interviews</h1>
          <p className="sub">
            {items === null
              ? "Loading…"
              : `${items.length} ${items.length === 1 ? "interview" : "interviews"}${query ? " found" : " logged by your team"}`}
          </p>
        </div>
        <button type="button" className="primary" onClick={() => setEditing("new")}>
          Log interview
        </button>
      </section>

      <div className="search">
        <input
          type="search"
          placeholder="Search interviews"
          aria-label="Search interviews"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {items !== null && items.length === 0 && (
        <div className="empty">
          <p className="empty-title">{query ? "No matches" : "Nothing logged yet"}</p>
          <p>
            {query
              ? "Try a company, an interviewer's name or a word from the notes."
              : "Log your first interview and it will show up here for the whole team."}
          </p>
        </div>
      )}

      <div className="timeline">
        {groups.map((group) => (
          <section key={group.label} className="day">
            <h2 className="day-label">{group.label}</h2>
            <ul className="entries">
              {group.items.map((item) => {
                const mine = item.userId === me.id;
                const expanded = open === item.id;
                return (
                  <li key={item.id} className="entry">
                    <button
                      type="button"
                      className="entry-main"
                      aria-expanded={expanded}
                      onClick={() => setOpen(expanded ? null : item.id)}
                    >
                      <time className="entry-time" dateTime={item.interviewAt}>
                        {timeLabel(new Date(item.interviewAt))}
                      </time>
                      <span className="entry-body">
                        <span className="entry-company">{item.company}</span>
                        <span className="entry-meta">
                          with {item.interviewer}
                          {item.position ? `, for ${item.position}` : ""}
                        </span>
                      </span>
                      <span className="entry-side">
                        {item.format && <span className="pill">{FORMAT_LABELS[item.format]}</span>}
                        <span className="entry-by">{mine ? "You" : item.userName}</span>
                      </span>
                    </button>
                    {expanded && (
                      <div className="entry-details">
                        <p>{item.details}</p>
                        <div className="entry-actions">
                          {mine && (
                            <button type="button" className="link" onClick={() => setEditing(item)}>
                              Edit
                            </button>
                          )}
                          {(mine || me.role === "admin") && (
                            <button
                              type="button"
                              className="link danger"
                              onClick={() => remove(item)}
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      {editing && (
        <InterviewSheet
          initial={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load(query.trim());
          }}
          onSessionLost={onSessionLost}
        />
      )}
    </>
  );
}
