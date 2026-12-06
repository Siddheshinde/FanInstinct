import { clampCursor, legal, wicketCount } from "./match.ts";
import type { Delivery, Match } from "../types/match.ts";

type Over = {
  number: number;
  runs: number;
  wickets: number;
  balls: number;
  entries: { delivery: Delivery; cursor: number }[];
};

export function revealedOvers(match: Match, cursor: number) {
  const rows: Over[] = [];
  const limit = clampCursor(match, cursor);
  for (let i = 0; i < limit; i++) {
    const delivery = match.deliveries[i];
    let row = rows.at(-1);
    if (!row || row.number !== delivery.over + 1) {
      row = {
        number: delivery.over + 1,
        runs: 0,
        wickets: 0,
        balls: 0,
        entries: [],
      };
      rows.push(row);
    }
    row.runs += delivery.runs.total;
    row.wickets += wicketCount(delivery);
    if (legal(delivery)) row.balls++;
    row.entries.push({ delivery, cursor: i + 1 });
  }
  return rows;
}

// Advance only when the fan requests it. A wide or no-ball cannot finish an over.
export function nextOverEnd(match: Match, cursor: number) {
  const start = clampCursor(match, cursor);
  for (let i = start; i < match.deliveries.length; i++) {
    if (match.deliveries[i + 1]?.over !== match.deliveries[i].over)
      return i + 1;
  }
  return start;
}
