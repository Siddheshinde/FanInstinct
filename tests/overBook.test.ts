import { test } from "node:test";
import assert from "node:assert/strict";
import match from "../src/data/match.json" with { type: "json" };
import { nextOverEnd, revealedOvers } from "../src/engine/overBook.ts";
import { stateAt } from "../src/engine/match.ts";

test("over breakdown uses only revealed records and reconciles runs, wickets and legal balls", () => {
  for (let n = 0; n <= match.deliveries.length; n++) {
    const overs = revealedOvers(match, n),
      state = stateAt(match, n);
    assert.deepEqual(
      overs.flatMap((o) => o.entries.map((e) => e.delivery.id)),
      match.deliveries.slice(0, n).map((d) => d.id),
    );
    assert.equal(
      overs.reduce((s, o) => s + o.runs, match.start.runs),
      state.runs,
    );
    assert.equal(
      overs.reduce((s, o) => s + o.wickets, match.start.wickets),
      state.wickets,
    );
    assert.equal(
      overs.reduce((s, o) => s + o.balls, match.start.balls),
      state.balls,
    );
  }
});
test("finishing an over includes wides, advances at boundaries and stops at the end", () => {
  for (const n of [0, 1, 3, 7]) assert.equal(nextOverEnd(match, n), 8);
  assert.equal(nextOverEnd(match, 8), 14);
  for (let n = 0; n < match.deliveries.length; n++) {
    const end = nextOverEnd(match, n);
    assert.ok(end > n && end <= match.deliveries.length);
    assert.equal(match.deliveries[n].over, match.deliveries[end - 1].over);
    assert.notEqual(match.deliveries[n].over, match.deliveries[end]?.over);
  }
  assert.equal(nextOverEnd(match, 39), 39);
});
