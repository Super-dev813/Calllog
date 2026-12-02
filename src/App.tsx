import { useEffect, useState } from "react";
import { api } from "./client";
import { AuthScreen } from "./components/AuthScreen";
import { InterviewsView } from "./components/InterviewsView";
import { PeopleView } from "./components/PeopleView";
import type { PublicUser } from "./shared/types";

type Tab = "interviews" | "people";

export default function App() {
  const [user, setUser] = useState<PublicUser | null | undefined>(undefined);
  const [tab, setTab] = useState<Tab>("interviews");

  useEffect(() => {
    api
      .me()
      .then(({ user }) => setUser(user))
      .catch(() => setUser(null));
  }, []);

  if (user === undefined) return <div className="boot" aria-busy="true" />;
  if (user === null) return <AuthScreen onSignedIn={setUser} />;

  const signOut = async () => {
    await api.logout().catch(() => undefined);
    setUser(null);
    setTab("interviews");
  };

  return (
    <div className="shell">
      <header className="bar">
        <div className="bar-inner">
          <span className="wordmark">Calllog</span>
          {user.role === "admin" && (
            <div className="segmented" role="tablist" aria-label="Sections">
              <button
                type="button"
                role="tab"
                aria-selected={tab === "interviews"}
                onClick={() => setTab("interviews")}
              >
                Interviews
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "people"}
                onClick={() => setTab("people")}
              >
                People
              </button>
            </div>
          )}
          <div className="account">
            <span className="account-name">{user.name}</span>
            <button type="button" className="link" onClick={signOut}>
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="page">
        {tab === "people" && user.role === "admin" ? (
          <PeopleView me={user} />
        ) : (
          <InterviewsView me={user} onSessionLost={() => setUser(null)} />
        )}
      </main>
    </div>
  );
}
