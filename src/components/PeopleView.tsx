import { useCallback, useEffect, useState } from "react";
import { api } from "../client";
import type { PublicUser } from "../shared/types";

export function PeopleView({ me }: { me: PublicUser }) {
  const [users, setUsers] = useState<PublicUser[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    api
      .users()
      .then(({ users }) => setUsers(users))
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(load, [load]);

  async function act(id: string, action: "approve" | "reject" | "revoke") {
    try {
      await api.userAction(id, action);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    }
  }

  async function reset(user: PublicUser) {
    const password = window.prompt(`New password for ${user.name} (at least 8 characters):`);
    if (!password) return;
    try {
      await api.resetPassword(user.id, password);
      window.alert(`Password changed. Share it with ${user.name} privately.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    }
  }

  const others = (users ?? []).filter((u) => u.id !== me.id);
  const pending = others.filter((u) => u.status === "pending");
  const approved = others.filter((u) => u.status === "approved");
  const rejected = others.filter((u) => u.status === "rejected");

  return (
    <>
      <section className="hero">
        <div>
          <h1>People</h1>
          <p className="sub">
            {users === null
              ? "Loading…"
              : pending.length
                ? `${pending.length} waiting for approval`
                : "No one is waiting for approval"}
          </p>
        </div>
      </section>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {pending.length > 0 && (
        <section className="day">
          <h2 className="day-label">Requests</h2>
          <ul className="entries">
            {pending.map((u) => (
              <li key={u.id} className="person">
                <PersonText user={u} />
                <div className="person-actions">
                  <button type="button" className="link danger" onClick={() => act(u.id, "reject")}>
                    Decline
                  </button>
                  <button
                    type="button"
                    className="primary small"
                    onClick={() => act(u.id, "approve")}
                  >
                    Approve
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="day">
        <h2 className="day-label">Team</h2>
        {approved.length === 0 ? (
          <p className="muted">Approved people will appear here.</p>
        ) : (
          <ul className="entries">
            {approved.map((u) => (
              <li key={u.id} className="person">
                <PersonText user={u} />
                <div className="person-actions">
                  <button type="button" className="link" onClick={() => reset(u)}>
                    Set password
                  </button>
                  <button type="button" className="link danger" onClick={() => act(u.id, "revoke")}>
                    Remove access
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {rejected.length > 0 && (
        <section className="day">
          <h2 className="day-label">No access</h2>
          <ul className="entries">
            {rejected.map((u) => (
              <li key={u.id} className="person">
                <PersonText user={u} />
                <div className="person-actions">
                  <button type="button" className="link" onClick={() => act(u.id, "approve")}>
                    Give access
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function PersonText({ user }: { user: PublicUser }) {
  return (
    <div className="person-text">
      <span className="entry-company">{user.name}</span>
      <span className="entry-meta">{user.email}</span>
    </div>
  );
}
