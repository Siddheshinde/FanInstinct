import { stateAt } from "./match.ts";
import type { Match, Moment } from "../types/match.ts";

function overStart(match: Match, cursor: number) {
  if (!cursor) return 0;
  const over = match.deliveries[cursor - 1].over;
  return match.deliveries.findIndex((d) => d.over === over);
}

export function impact(match: Match, moment: Moment) {
  const before =
    moment.kind === "over"
      ? stateAt(match, overStart(match, moment.cursor))
      : moment.before;
  if (moment.kind === "finish")
    return moment.after.result ?? "The innings is complete.";
  if (moment.kind === "wicket")
    return `${10 - moment.after.wickets} wickets remain, with ${moment.after.runsNeeded} runs still needed.`;
  const from = before.requiredRate;
  const to = moment.after.requiredRate;
  if (from === null || to === null) return moment.detail;
  const rate = (n: number) => Number(n.toFixed(2)).toString();
  return `Before that ${moment.kind === "over" ? "over" : "delivery"}, South Africa needed ${rate(from)} runs per over. After it, they needed ${rate(to)}.`;
}

export function featuredMoment(match: Match, moments: Moment[]) {
  // Compare recent significant events; the finish and dismissals take precedence.
  const recentOver = moments.at(-1)?.event.over ?? 0;
  const recent = moments.filter((m) => m.event.over >= recentOver - 1);
  const score = (m: Moment) => {
    if (m.kind === "finish") return Infinity;
    if (m.kind === "wicket") return 100;
    const start =
      m.kind === "over" ? stateAt(match, overStart(match, m.cursor)) : m.before;
    return Math.abs((m.after.requiredRate ?? 0) - (start.requiredRate ?? 0));
  };
  return recent.reduce<Moment | undefined>(
    (best, m) => (!best || score(m) >= score(best) ? m : best),
    undefined,
  );
}

export function overDetail(match: Match, cursor: number) {
  const start = overStart(match, cursor);
  const balls = match.deliveries.slice(start, cursor);
  const boundaries = balls.filter(
    (d) => [4, 6].includes(d.runs.batter) && !d.runs.non_boundary,
  ).length;
  const wickets =
    stateAt(match, cursor).wickets - stateAt(match, start).wickets;
  return `South Africa hit ${boundaries} ${boundaries === 1 ? "boundary" : "boundaries"} and lost ${wickets} ${wickets === 1 ? "wicket" : "wickets"} in the over.`;
}
