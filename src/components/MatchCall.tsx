import { useEffect, useRef, useState } from "react";
import type { Match, Level } from "../types/match";
import type { Journal } from "../journal/useJournal";
import type { Take } from "../journal/model";
import { requestAnalysis } from "../services/ai";
import { describe } from "../engine/match";

type Props = {
  match: Match;
  cursor: number;
  level: Level;
  take?: Take;
  journal: Journal;
  available: boolean;
  pause: () => void;
  next: () => void;
};

export function MatchCall({
  match,
  cursor,
  level,
  take,
  journal,
  available,
  pause,
  next,
}: Props) {
  const [draft, setDraft] = useState("");
  const [reason, setReason] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const after = take && cursor > take.cursor;
  function save(claim: string) {
    pause();
    try {
      journal.saveTake({
        openingCall: true,
        cursor,
        level,
        opinion:
          reason.trim() && !editing ? claim + " " + reason.trim() : claim,
        choice: "kept",
        revised: claim,
        reasoning: editing ? "" : reason.trim(),
        analysis: null,
        supportId: "",
        opposeId: "",
      });
    } catch {
      setError("Your call could not be saved. Please try again.");
    }
  }
  async function challenge() {
    if (!take || busy) return;
    pause();
    const request = new AbortController();
    controller.current = request;
    const timer = window.setTimeout(() => request.abort("timeout"), 26000);
    setBusy(true);
    setError("");
    try {
      const result = await requestAnalysis(
        {
          action: "challenge",
          opinion: take.original,
          level: take.level,
          cursor: take.cursor,
        },
        request.signal,
      );
      if (!request.signal.aborted && result.action === "challenge")
        journal.attachAnalysis(take.id, result);
    } catch (err) {
      if (!request.signal.aborted || request.signal.reason === "timeout")
        setError(
          request.signal.reason === "timeout" ? "Gemini timed out. Please retry." : err instanceof Error ? err.message : "Feedback is unavailable. You can retry or keep following the replay.",
        );
    } finally {
      window.clearTimeout(timer);
      setBusy(false);
    }
  }
  return (
    <section className="match-call" aria-label="Your match call">
      <div>
        <h2>
          {!take
            ? "Would you attack the next over or rotate the strike?"
            : after
              ? "After the next ball"
              : "Your call before the next ball"}
        </h2>
        {take ? (
          <>
            <p>
              <b>
                Your call at {take.snapshot.runs}/{take.snapshot.wickets}
              </b>{" "}
              · {take.original}
            </p>
            {take.choice !== "kept" && (
              <p>
                <b>After reviewing the evidence</b> · {take.revised}
              </p>
            )}
            {after && (
              <p>
                <b>What happened</b> · {describe(match.deliveries[cursor - 1])}
              </p>
            )}
          </>
        ) : (
          <p>Pick a plan, then see if the next ball changes your mind.</p>
        )}
      </div>
      {!take && !editing && (
        <div className="control-row">
          <button
            className="primary"
            onClick={() => save("I would attack and look for a boundary.")}
          >
            Attack
          </button>
          <button
            className="subtle"
            onClick={() =>
              save("I would rotate the strike and look for singles.")
            }
          >
            Rotate the strike
          </button>
          <button
            className="subtle"
            onClick={() => {
              pause();
              setEditing(true);
            }}
          >
            My own call
          </button>
        </div>
      )}
      {!take && !editing && (
        <details
          onToggle={(e) => {
            if (e.currentTarget.open) pause();
          }}
        >
          <summary>Add a reason before choosing (optional)</summary>
          <label>
            My reasoning
            <textarea
              rows={2}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
        </details>
      )}
      {take && !after && (
        <div className="control-row">
          <button className="primary" onClick={next}>
            Watch the next delivery →
          </button>
          {available && !take.review.ai && (
            <button className="subtle" disabled={busy} onClick={challenge}>
              {busy ? "Checking evidence…" : "Ask Gemini about my call"}
            </button>
          )}
        </div>
      )}
      {take?.review.ai && (
        <details open>
          <summary>Gemini’s reading of your call</summary>
          <p>{take.review.ai.reasoning}</p>
          {[
            ...take.review.support,
            ...take.review.oppose,
            ...take.review.context,
          ].map((f) => (
            <p key={f.id}>{f.text}</p>
          ))}
          {take.review.ai.missing.map((s) => (
            <p key={s}>{s}</p>
          ))}
        </details>
      )}
      {take &&
        after &&
        (!take.later || take.later.cursor === cursor) &&
        !editing &&
        (take.later ? (
          <p>
            <b>Your reflection</b> · {take.later.text}
          </p>
        ) : (
          <div className="control-row">
            <button
              className="subtle"
              onClick={() =>
                journal.addLater(
                  take.id,
                  cursor,
                  "I would keep my original view.",
                )
              }
            >
              Keep my view
            </button>
            <button
              className="subtle"
              onClick={() => {
                pause();
                setEditing(true);
              }}
            >
              Revise my view
            </button>
          </div>
        ))}
      {editing && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!draft.trim()) return;
            if (take) journal.addLater(take.id, cursor, draft.trim());
            else save(draft.trim());
            setEditing(false);
          }}
        >
          <label>
            {take ? "What changed your mind?" : "What would you do, and why?"}
            <textarea
              autoFocus
              maxLength={600}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={2}
            />
          </label>
          <div className="control-row">
            <button className="primary" disabled={!draft.trim()}>
              {take ? "Save reflection" : "Save my call"}
            </button>
            <button
              className="subtle"
              type="button"
              onClick={() => setEditing(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
      <small>
        {journal.storageWarning
          ? "Kept in this tab for this session."
          : "Your journal is private to this browser."}
        {available &&
          take &&
          !after &&
          !take.review.ai &&
          " Asking Gemini sends your call and match evidence for feedback."}
      </small>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
