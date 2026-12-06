import { ballLabel, describe, overs, stateAt } from "../engine/match";
import type { Fact } from "../engine/evidence";
import type { Match } from "../types/match";

export function MatchFacts({
  match,
  items,
  empty,
}: {
  match: Match;
  items: Fact[];
  empty: string;
}) {
  if (!items.length) return <p className="muted">{empty}</p>;
  return (
    <div className="facts">
      {items.map((fact) => {
        const state = stateAt(match, fact.cursor);
        const delivery = match.deliveries[fact.cursor - 1];
        return (
          <details className="fact citation" key={fact.id}>
            <summary>
              <span>
                <small>{fact.label}</small>
              </span>
              <span className="citation-toggle" aria-hidden="true">
                +
              </span>
            </summary>
            <div className="source-detail">
              <p>{fact.text}</p>
              <b>
                {delivery
                  ? `Delivery ${ballLabel(match, fact.cursor)}`
                  : "Opening scorecard"}
              </b>
              {delivery && <p>{describe(delivery)}</p>}
              <p>
                {match.batting} {state.runs}/{state.wickets} after{" "}
                {overs(state.balls, match.ballsPerOver)} overs.
              </p>
              <small>Source · Cricsheet record {match.id}</small>
            </div>
          </details>
        );
      })}
    </div>
  );
}
