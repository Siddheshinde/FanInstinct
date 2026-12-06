// Normalize the 2024 final only. Verification mode compares without changing files.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const [input, start = '14', mode] = process.argv.slice(2);
const startOver = Number(start);
if (!input || !Number.isInteger(startOver) || startOver < 0 || startOver > 19 ||
    (mode && mode !== '--check')) {
  throw Error('Usage: node scripts/import-match.mjs path/to/1415755.json [startOver=14] [--check]');
}

const source = readFileSync(input);
const raw = JSON.parse(source);
const info = raw.info;
const [firstInnings, chase] = raw.innings;
assert.equal(info.dates[0], '2024-06-29');
assert.equal(info.event.name, "ICC Men's T20 World Cup");
assert.equal(info.event.stage, 'Final');
assert.equal(info.overs, 20);
assert.equal(info.balls_per_over, 6);
assert.equal(firstInnings.team, 'India');
assert.equal(chase.team, 'South Africa');

function deliveries(innings, number) {
  return innings.overs.flatMap(over => over.deliveries.map((delivery, index) => ({
    id: `${number}-${over.over}-${index + 1}`,
    over: over.over,
    batter: delivery.batter,
    bowler: delivery.bowler,
    nonStriker: delivery.non_striker,
    runs: delivery.runs,
    ...(delivery.extras && { extras: delivery.extras }),
    ...(delivery.wickets && { wickets: delivery.wickets })
  })));
}

function totals(records) {
  const result = { runs: 0, wickets: 0, balls: 0 };
  for (const record of records) {
    assert.equal(record.runs.total, record.runs.batter + record.runs.extras);
    result.runs += record.runs.total;
    result.wickets += (record.wickets ?? []).filter(w => w.kind !== 'retired hurt').length;
    if (!record.extras?.wides && !record.extras?.noballs) result.balls++;
  }
  return result;
}

const first = totals(deliveries(firstInnings, 1));
const all = deliveries(chase, 2);
assert.deepEqual(first, { runs: 176, wickets: 7, balls: 120 });
assert.deepEqual(totals(all), { runs: 169, wickets: 8, balls: 120 });
assert.deepEqual(chase.target, { overs: 20, runs: 177 });

const match = {
  id: '1415755',
  title: `${info.event.name} · ${info.event.stage}`,
  date: info.dates[0],
  venue: `${info.venue}, ${info.city}, Barbados`,
  batting: chase.team,
  defending: firstInnings.team,
  firstInnings: first,
  target: chase.target.runs,
  totalBalls: chase.target.overs * info.balls_per_over,
  ballsPerOver: info.balls_per_over,
  start: totals(all.filter(d => d.over < startOver)),
  deliveries: all.filter(d => d.over >= startOver),
  source: {
    url: 'https://cricsheet.org/downloads/icc_mens_t20_world_cup_json.zip',
    snapshotUrl: 'https://www.cricbuzz.com/live-cricket-scorecard/87878/rsa-vs-ind-final-icc-mens-t20-world-cup-2024',
    description: `Ball-by-ball data from Cricsheet record 1415755, revision ${raw.meta.revision}. The replay covers overs ${startOver + 1}–20 of South Africa’s chase.`,
    granularity: startOver === 0 ? 'Full chase replay' : `${20 - startOver}-over delivery replay`,
    sha256: createHash('sha256').update(source).digest('hex'),
    license: 'https://opendatacommons.org/licenses/by/1-0/'
  }
};

const output = new URL('../src/data/match.json', import.meta.url);
if (mode === '--check') {
  assert.deepEqual(match, JSON.parse(readFileSync(output)));
  console.log(`Verified all ${match.deliveries.length} deliveries, opening state, target and provenance against the supplied source.`);
} else {
  writeFileSync(output, JSON.stringify(match, null, 2) + '\n');
  console.log(`Imported ${match.deliveries.length} deliveries, starting at ${match.start.runs}/${match.start.wickets}.`);
}
