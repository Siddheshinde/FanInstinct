import type {Match, Level, Delivery, State} from '../types/match.ts';
import {stateAt, clampCursor, ballLabel, describe, legal, isDismissal, wicketCount, overs, explanation} from './match.ts';
export type Fact = {id:string; label:string; text:string; cursor:number};
export const LAW_URL='https://www.lords.org/mcc/about-the-laws-of-cricket';
export const concepts={
 chase:{title:'Chasing a target',law:'Law 16 · The result',text:'The team batting second needs one more run than the first team scored to win a normal, uninterrupted match. Equal scores at the end are a tie. Competition rules may provide a tie-break.'},
 over:{title:'Overs and legal deliveries',law:'Law 17 · The over',text:'An over consists of six valid deliveries. Wides and no-balls do not count towards those six.'},
 rate:{title:'Required run rate',law:'Match arithmetic',text:'Runs still needed divided by remaining legal balls, multiplied by six. It tells you the scoring pace the chasing team needs from here.'},
 wicket:{title:'Losing a wicket',law:'Laws 32–40 · Dismissals',text:'A dismissal removes a batter from the innings. In a normal eleven-player team, ten dismissals end the innings.'},
 caught:{title:'Caught',law:'Law 33 · Caught',text:'A batter can be dismissed caught when a legal delivery touches the bat and a fielder completes a fair catch before the ball touches the ground. The delivery record names the dismissal and the player who took the catch.'},
 boundary:{title:'Boundaries',law:'Law 19 · Boundaries',text:'A ball hit by the bat that reaches the boundary after touching the ground ordinarily earns four runs. A ball hit over the boundary without grounding inside earns six.'},
 wide:{title:'Wide ball',law:'Law 22 · Wide ball',text:'A wide adds at least one extra run and does not count as a legal delivery. The batting team may receive additional runs.'},
 noBall:{title:'No-ball',law:'Law 21 · No ball',text:'A no-ball gives the batting side a penalty run and does not count as a legal delivery. Additional runs may be scored.'},
 bye:{title:'Byes and leg byes',law:'Law 23 · Bye and leg bye',text:'Byes or eligible leg byes add to the team total rather than the batter’s score. A legal delivery still counts.'},
 dot:{title:'Dot ball',law:'Scoring terminology',text:'A dot ball is a delivery on which no runs are scored. In a chase, a legal dot ball reduces the number of balls left without reducing the runs needed.'}
} as const;
export type ConceptKey=keyof typeof concepts;
export function ruleKeys(event?: Delivery): ConceptKey[] {
  const keys: ConceptKey[] = [];
  if (event) {
    if (event.wickets?.some(w => w.kind === 'caught' || w.kind === 'caught and bowled')) keys.push('caught');
    if (wicketCount(event)) keys.push('wicket');
    if (event.extras?.wides) keys.push('wide');
    if (event.extras?.noballs) keys.push('noBall');
    if (event.extras?.byes || event.extras?.legbyes) keys.push('bye');
    if ([4, 6].includes(event.runs.batter) && !event.runs.non_boundary) keys.push('boundary');
    if (legal(event) && event.runs.total === 0 && !wicketCount(event)) keys.push('dot');
  }
  keys.push('rate', 'over', 'chase');
  return keys.slice(0, 4);
}

function scoreText(match: Match, state: State) {
  const score = `${match.batting} ${state.runs}/${state.wickets} at ${overs(state.balls, match.ballsPerOver)} overs.`;
  if (state.finished) return `${score} ${state.result}.`;
  return `${score} ${state.runsNeeded} runs needed from ${state.ballsRemaining} legal deliveries. Required rate ${state.requiredRate?.toFixed(2)} runs per over.`;
}

type PlayerLine = { runs: number; legalBalls: number; dots: number; dismissed: boolean; cursor: number };

export function evidence(match: Match, cursor: number) {
  const n = clampCursor(match, cursor);
  const start = stateAt(match, 0);
  const current = stateAt(match, n);
  const facts: Fact[] = [
    { id: 'start', label: 'Replay start', text: scoreText(match, start), cursor: 0 },
    { id: 'current', label: 'Selected match position', text: scoreText(match, current), cursor: n }
  ];
  const oversSeen = new Map<number, { first: number; last: number }>();
  const players = new Map<string, PlayerLine>();
  function player(name: string) {
    let line = players.get(name);
    if (!line) {
      line = { runs: 0, legalBalls: 0, dots: 0, dismissed: false, cursor: 0 };
      players.set(name, line);
    }
    return line;
  }
  for (let i = 1; i <= n; i++) {
    const d = match.deliveries[i - 1];
    const after = stateAt(match, i);
    facts.push({
      id: d.id, label: `Delivery ${ballLabel(match, i)}`,
      text: `${describe(d)}. Team added ${d.runs.total} and reached ${after.runs}/${after.wickets}.`,
      cursor: i
    });
    const group = oversSeen.get(d.over);
    if (group) group.last = i;
    else oversSeen.set(d.over, { first: i - 1, last: i });

    const batter = player(d.batter);
    batter.cursor = i;
    batter.runs += d.runs.batter;
    if (legal(d)) {
      batter.legalBalls++;
      if (d.runs.total === 0) batter.dots++;
    }
    for (const wicket of d.wickets ?? []) {
      if (isDismissal(wicket)) {
        const out = player(wicket.player_out);
        out.dismissed = true;
        out.cursor = i;
      }
    }
  }
  for (const [over, group] of oversSeen) {
    const before = stateAt(match, group.first);
    const after = stateAt(match, group.last);
    const legalBalls = after.balls - before.balls;
    const complete = legalBalls === match.ballsPerOver;
    facts.push({
      id: `over-${over}`, label: `Over ${over + 1}${complete ? '' : ' (partial)'}`,
      text: `${after.runs - before.runs} team runs, ${after.wickets - before.wickets} dismissals, ${legalBalls} legal deliveries. ${scoreText(match, after)}`,
      cursor: group.last
    });
  }
  let index = 0;
  for (const [name, line] of players) {
    facts.push({
      id: `player-${index++}`, label: `${name} · replay excerpt`,
      text: `${name} scored ${line.runs} off the bat in the revealed excerpt. On strike for ${line.legalBalls} legal deliveries, including ${line.dots} with no team runs. ${line.dismissed ? 'Dismissed' : 'No dismissal recorded'} in this excerpt.`,
      cursor: line.cursor
    });
  }
  return { facts, current, rules: ruleKeys(match.deliveries[n - 1]), cursor: n };
}

export function rateSeries(match: Match, cursor: number) {
  return Array.from({ length: clampCursor(match, cursor) + 1 }, (_, i) => {
    const state = stateAt(match, i);
    return {
      cursor: i, rate: state.requiredRate, score: state.runs, wickets: state.wickets,
      balls: state.balls, label: overs(state.balls, match.ballsPerOver)
    };
  });
}

export function localExplanation(match: Match, cursor: number, level: Level) {
  const n = clampCursor(match, cursor);
  const current = stateAt(match, n);
  const d = match.deliveries[n - 1];
  let detail = match.start.balls
    ? `The first ${match.start.balls / match.ballsPerOver} overs are already on the board. Each over gives the batting side ${match.ballsPerOver} valid balls.`
    : `This chase starts at the first delivery. Each over has ${match.ballsPerOver} valid balls.`;
  let next = `See how quickly the runs needed fall as each ball is used.`;
  if (d) {
    const before = stateAt(match, n - 1);
    detail = `${describe(d)}.`;
    if (current.finished) {
      detail += ` The innings ended at ${current.runs}/${current.wickets}.`;
    } else if (!legal(d)) {
      detail += ` The score increased and the batting side still has ${current.ballsRemaining} valid deliveries left.`;
    } else if (wicketCount(d)) {
      detail += ` The batting side has ${10 - current.wickets} wickets left.`;
      next = 'Watch how quickly runs come after the change of batter.';
    } else if (d.runs.total === 0) {
      detail += ' The target is just as far away, with one fewer ball to reach it.';
    } else if (level !== 'beginner' && before.requiredRate !== null && current.requiredRate !== null) {
      detail += ` The required pace moved from ${before.requiredRate.toFixed(2)} to ${current.requiredRate.toFixed(2)} runs per over.`;
    } else {
      detail += ` The target is ${d.runs.total} ${d.runs.total === 1 ? 'run' : 'runs'} closer and one ball has been used.`;
    }
  }
  if (current.finished) next = 'Look back at the evidence available when you formed your take.';
  else if (level !== 'beginner' && (!d || !wicketCount(d))) {
    next = 'Track the required rate alongside wickets in hand as the next over unfolds.';
  }
  return { summary: explanation(match, current, level), detail, next, rules: ruleKeys(d) };
}
