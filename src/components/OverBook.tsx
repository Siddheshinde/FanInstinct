import { useState } from "react";
import { ballLabel, chip, describe, stateAt } from "../engine/match";
import { revealedOvers } from "../engine/overBook";
import type { Match } from "../types/match";

export function OverBook({
  match,
  cursor,
  onTake,
  onPause,
}: {
  match: Match;
  cursor: number;
  onTake: (position: number) => void;
  onPause: () => void;
}) {
  const overs = revealedOvers(match, cursor);
  const [chosen, setChosen] = useState<number | null>(null);
  const [ball, setBall] = useState<number | null>(null);
  const over = overs.find((row) => row.number === chosen) ?? overs.at(-1);
  const picked = over?.entries.find((entry) => entry.cursor === ball);
  const max = Math.max(
    6,
    ...(over?.entries.map((entry) => entry.delivery.runs.total) ?? []),
  );
  if (!over)
    return (
      <div className="over-book over-empty">
        Play the next ball to see how the over develops.
      </div>
    );
  return (
    <section className="over-book" aria-label="Over breakdown">
      <div className="over-heading">
        <div>
          <h2>Inside the over</h2>
          <p>
            {over.runs} {over.runs === 1 ? "run" : "runs"} · {over.wickets}{" "}
            {over.wickets === 1 ? "wicket" : "wickets"} · {over.balls} legal{" "}
            {over.balls === 1 ? "ball" : "balls"}
          </p>
        </div>
        <select
          aria-label="Over to inspect"
          value={over.number}
          onChange={(e) => {
            onPause();
            setChosen(Number(e.target.value));
            setBall(null);
          }}
        >
          {overs.map((row) => (
            <option value={row.number} key={row.number}>
              Over {row.number}
            </option>
          ))}
        </select>
      </div>
      <div className="over-deliveries">
        {over.entries.map((entry) => {
          const { delivery: d, cursor: n } = entry;
          const boundary =
            [4, 6].includes(d.runs.batter) && !d.runs.non_boundary;
          return (
            <button
              key={d.id}
              className={
                "delivery-bar" +
                (boundary ? " hit" : "") +
                (chip(d) === "W" ? " out" : "")
              }
              aria-pressed={picked?.cursor === n}
              aria-label={`Inspect delivery ${ballLabel(match, n)}: ${describe(d)}`}
              onClick={() => {
                onPause();
                setBall(n === ball ? null : n);
              }}
            >
              <span className="bar-track">
                <span
                  style={{
                    height: `${Math.max(3, (d.runs.total / max) * 100)}%`,
                  }}
                />
              </span>
              <b>{chip(d)}</b>
            </button>
          );
        })}
      </div>
      {picked ? (
        <div className="over-inspect" aria-live="polite">
          <p>
            <b>{ballLabel(match, picked.cursor)}</b> ·{" "}
            {describe(picked.delivery)}. Score{" "}
            {stateAt(match, picked.cursor).runs}/
            {stateAt(match, picked.cursor).wickets}.
          </p>
          <button className="text-action" onClick={() => onTake(picked.cursor)}>
            Write a take on this ball →
          </button>
        </div>
      ) : (
        <small className="over-hint">Select a ball to inspect the score.</small>
      )}
    </section>
  );
}
