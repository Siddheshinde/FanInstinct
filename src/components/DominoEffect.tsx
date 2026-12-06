import { evidence, rateSeries } from "../engine/evidence";
import { overs, stateAt } from "../engine/match";
import type { Match } from "../types/match";
import { MatchFacts } from "./MatchFacts";

function RateChart({ match, cursor }: { match: Match; cursor: number }) {
  const series = rateSeries(match, cursor);
  const points = series.flatMap((p) =>
    p.rate === null ? [] : [{ ...p, rate: p.rate }],
  );
  if (!points.length)
    return (
      <p className="muted">There is no required rate for a completed chase.</p>
    );
  const first = points[0],
    last = points[points.length - 1];
  const ceiling = Math.max(
    12,
    Math.ceil(Math.max(...points.map((p) => p.rate)) / 6) * 6,
  );
  const x = (n: number) => 42 + (n / Math.max(1, cursor)) * 528;
  const y = (rate: number) => 144 - (rate / ceiling) * 130;
  const line = points
    .map((p, index) => `${index ? "L" : "M"} ${x(p.cursor)} ${y(p.rate)}`)
    .join(" ");
  return (
    <figure className="rate-chart">
      <figcaption>Required runs per over</figcaption>
      <svg
        viewBox="0 0 602 178"
        role="img"
        aria-label={`Required rate from ${first.rate.toFixed(2)} to ${last.rate.toFixed(2)} runs per over across the displayed deliveries`}
      >
        {[0, 0.5, 1].map((fraction) => (
          <g key={fraction}>
            <line
              x1="42"
              x2="570"
              y1={y(ceiling * fraction)}
              y2={y(ceiling * fraction)}
              className="chart-grid"
            />
            <text x="30" y={y(ceiling * fraction) + 4} textAnchor="end">
              {ceiling * fraction}
            </text>
          </g>
        ))}
        <path
          d={`${line} L ${x(last.cursor)} 144 L 42 144 Z`}
          fill="var(--accent)"
          opacity=".07"
        />
        <path
          d={line}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {points
          .filter(
            (p) =>
              p.cursor === 0 ||
              p.cursor === last.cursor ||
              (match.deliveries[p.cursor - 1]?.wickets?.length ?? 0) > 0,
          )
          .map((p) => (
            <circle
              key={p.cursor}
              cx={x(p.cursor)}
              cy={y(p.rate)}
              r="4"
              fill="var(--accent)"
            >
              <title>
                {p.label} overs · {p.rate.toFixed(2)} required
              </title>
            </circle>
          ))}
        <text x="42" y="169">
          {first.label} ov
        </text>
        {cursor > 0 && (
          <text x="570" y="169" textAnchor="end">
            {series[series.length - 1].label} ov
          </text>
        )}
      </svg>
      {last.cursor < cursor && (
        <p className="tiny muted">
          The line ends at the last delivery with a required scoring rate.
        </p>
      )}
    </figure>
  );
}

export function DominoEffect({
  match,
  cursor,
  onChallenge,
}: {
  match: Match;
  cursor: number;
  onChallenge: () => void;
}) {
  const snapshot = evidence(match, cursor);
  const start = stateAt(match, 0);
  const now = snapshot.current;
  const runs = now.runs - start.runs;
  const balls = now.balls - start.balls;
  const wickets = now.wickets - start.wickets;
  return (
    <div className="panel-body">
      <div className="split domino-split">
        <div>
          <h3>How did the chase change?</h3>
          <RateChart match={match} cursor={cursor} />
        </div>
        <div className="note rate-readout">
          <span className="eyebrow">Scoring pace needed</span>
          <div className="rate-comparison">
            <span>
              <b>{start.requiredRate?.toFixed(2) ?? "—"}</b>
              <small>At {overs(start.balls)} overs</small>
            </span>
            <span aria-hidden="true">→</span>
            <span>
              <b>{now.requiredRate?.toFixed(2) ?? "—"}</b>
              <small>
                {now.finished
                  ? "Innings complete"
                  : `At ${overs(now.balls)} overs`}
              </small>
            </span>
          </div>
          <p>
            {cursor
              ? `Across this stretch, ${match.batting} scored ${runs} runs from ${balls} legal deliveries and lost ${wickets} ${wickets === 1 ? "wicket" : "wickets"}.`
              : "Step through the replay to compare scoring pace across deliveries."}
          </p>
        </div>
      </div>
      <h4>Over-by-over evidence</h4>
      <MatchFacts
        match={match}
        items={snapshot.facts.filter((f) => f.id.startsWith("over-")).reverse()}
        empty="The next delivery starts the first recorded over."
      />
      <div>
        <button className="subtle" onClick={onChallenge}>
          Write a take about this over
        </button>
      </div>
    </div>
  );
}
