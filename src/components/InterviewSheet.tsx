import { type FormEvent, useEffect, useRef, useState } from "react";
import { ApiError, api } from "../client";
import { COUNTRIES } from "../countries";
import { toLocalInput } from "../dates";
import type { Interview, PublicUser } from "../shared/types";

interface Props {
  me: PublicUser;
  initial: Interview | null;
  onClose: () => void;
  onSaved: () => void;
  onSessionLost: () => void;
}

export function InterviewSheet({ me, initial, onClose, onSaved, onSessionLost }: Props) {
  const [when, setWhen] = useState(toLocalInput(initial?.interviewAt ?? new Date().toISOString()));
  const [name, setName] = useState(initial?.name ?? me.name);
  const [withName, setWithName] = useState(initial?.withName ?? "");
  const [country, setCountry] = useState(initial?.country ?? "");
  const [details, setDetails] = useState(initial?.details ?? "");
  const [etc, setEtc] = useState(initial?.etc ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const withField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    withField.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const at = new Date(when);
    if (Number.isNaN(at.getTime())) {
      setError("Choose when the interview happened.");
      return;
    }
    setBusy(true);
    setError("");
    const input = { interviewAt: at.toISOString(), name, withName, country, details, etc };
    try {
      if (initial) await api.updateInterview(initial.id, input);
      else await api.createInterview(input);
      onSaved();
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) onSessionLost();
      else setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="scrim">
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
        <form onSubmit={submit}>
          <div className="sheet-head">
            <button type="button" className="link" onClick={onClose}>
              Cancel
            </button>
            <h2 id="sheet-title">{initial ? "Edit interview" : "New interview"}</h2>
            <button type="submit" className="link strong" disabled={busy}>
              {initial ? "Save" : "Log"}
            </button>
          </div>

          <div className="field-group">
            <label className="field">
              <span>Time</span>
              <input
                type="datetime-local"
                value={when}
                onChange={(e) => setWhen(e.target.value)}
                required
              />
            </label>
            <label className="field">
              <span>Name</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Who did the call"
                autoComplete="name"
                required
              />
            </label>
            <label className="field">
              <span>Interview with</span>
              <input
                ref={withField}
                value={withName}
                onChange={(e) => setWithName(e.target.value)}
                placeholder="Who you spoke with"
                required
              />
            </label>
            <label className="field">
              <span>Country</span>
              <input
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                list="calllog-countries"
                placeholder="Their nationality"
                autoComplete="off"
              />
              <datalist id="calllog-countries">
                {COUNTRIES.map((c) => (
                  <option key={c.code} value={c.name} />
                ))}
              </datalist>
            </label>
          </div>

          <div className="field-group">
            <label className="field stacked">
              <span>Details</span>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                rows={4}
                placeholder="A few sentences about the interview"
                required
              />
            </label>
          </div>

          <div className="field-group">
            <label className="field stacked">
              <span>ETC</span>
              <textarea
                value={etc}
                onChange={(e) => setEtc(e.target.value)}
                rows={3}
                placeholder="Anything else that happened during the interview"
              />
            </label>
          </div>

          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
