import { type FormEvent, useEffect, useRef, useState } from "react";
import { ApiError, api } from "../client";
import { toLocalInput } from "../dates";
import { FORMAT_LABELS, FORMATS, type Interview, type InterviewFormat } from "../shared/types";

interface Props {
  initial: Interview | null;
  onClose: () => void;
  onSaved: () => void;
  onSessionLost: () => void;
}

export function InterviewSheet({ initial, onClose, onSaved, onSessionLost }: Props) {
  const [when, setWhen] = useState(toLocalInput(initial?.interviewAt ?? new Date().toISOString()));
  const [company, setCompany] = useState(initial?.company ?? "");
  const [interviewer, setInterviewer] = useState(initial?.interviewer ?? "");
  const [position, setPosition] = useState(initial?.position ?? "");
  const [format, setFormat] = useState<InterviewFormat>(initial?.format ?? "");
  const [details, setDetails] = useState(initial?.details ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const firstField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    firstField.current?.focus();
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
    const input = {
      interviewAt: at.toISOString(),
      company,
      interviewer,
      position,
      format,
      details,
    };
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
              <span>Company</span>
              <input
                ref={firstField}
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                required
              />
            </label>
            <label className="field">
              <span>Interviewer</span>
              <input
                value={interviewer}
                onChange={(e) => setInterviewer(e.target.value)}
                placeholder="Who you spoke with"
                required
              />
            </label>
            <label className="field">
              <span>Position</span>
              <input
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                placeholder="Optional"
              />
            </label>
          </div>

          <div className="field-group">
            <label className="field">
              <span>When</span>
              <input
                type="datetime-local"
                value={when}
                onChange={(e) => setWhen(e.target.value)}
                required
              />
            </label>
            <div className="field">
              <span id="format-label">Format</span>
              <fieldset className="chips" aria-labelledby="format-label">
                {FORMATS.filter((f) => f !== "").map((f) => (
                  <label key={f} className="chip">
                    <input
                      type="radio"
                      name="format"
                      value={f}
                      checked={format === f}
                      onChange={() => setFormat(f)}
                      onClick={() => format === f && setFormat("")}
                    />
                    {FORMAT_LABELS[f]}
                  </label>
                ))}
              </fieldset>
            </div>
          </div>

          <div className="field-group">
            <label className="field stacked">
              <span>Details</span>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                rows={6}
                placeholder="What was discussed, how it went, next steps"
                required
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
