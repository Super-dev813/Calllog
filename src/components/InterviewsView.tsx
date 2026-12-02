import { useCallback, useEffect, useState } from "react";
import { ApiError, api } from "../client";
import { flagFor } from "../countries";
import { dayLabel, timeLabel } from "../dates";
import type { Interview, PublicUser } from "../shared/types";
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
    if (!window.confirm(`Delete the interview with ${item.withName}? This can't be undone.`)) {
      return;
    }
    try {
      await api.deleteInterview(item.id);
      load(query.trim());
    } catch (e) {
      handleError(e);
    }
  }

  return (
    <>
      <section className="hero">
        <div>
          <h1>Interviews</h1>
          <p className="sub">
            {items === null
              ? "Loading…"
              : `${items.length} ${items.length === 1 ? "interview" : "interviews"}${query ? " found" : " logged"}`}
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

      {items !== null && items.length === 0 ? (
        <div className="empty">
          <p className="empty-title">{query ? "No matches" : "Nothing logged yet"}</p>
          <p>
            {query
              ? "Try a name, a country or a word from the details."
              : "Log your first interview and it will show up here for the whole team."}
          </p>
        </div>
      ) : (
        <div className="log">
          <table>
            <thead>
              <tr>
                <th scope="col">Time</th>
                <th scope="col">Name</th>
                <th scope="col">Interview with</th>
                <th scope="col">Country</th>
                <th scope="col">Details</th>
                <th scope="col">ETC</th>
              </tr>
            </thead>
            <tbody>
              {(items ?? []).map((item) => {
                const at = new Date(item.interviewAt);
                const mine = item.userId === me.id;
                return (
                  <tr key={item.id}>
                    <td className="col-time" data-label="Time">
                      <time dateTime={item.interviewAt}>
                        <span className="date-part">{dayLabel(at)}</span>
                        <span className="clock">{timeLabel(at)}</span>
                      </time>
                      {(mine || me.role === "admin") && (
                        <span className="row-actions">
                          {mine && (
                            <button type="button" className="link" onClick={() => setEditing(item)}>
                              Edit
                            </button>
                          )}
                          <button
                            type="button"
                            className="link danger"
                            onClick={() => remove(item)}
                          >
                            Delete
                          </button>
                        </span>
                      )}
                    </td>
                    <td className="col-name" data-label="Name">
                      {item.name}
                    </td>
                    <td className="col-with" data-label="Interview with">
                      {item.withName}
                    </td>
                    <td className="col-country" data-label="Country">
                      {item.country ? `${flagFor(item.country)} ${item.country}`.trim() : ""}
                    </td>
                    <td className="col-text" data-label="Details">
                      {item.details}
                    </td>
                    <td className="col-text col-etc" data-label="ETC">
                      {item.etc}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <InterviewSheet
          me={me}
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
