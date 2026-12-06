import type { Delivery, Level, Match, Moment, State, Wicket } from '../types/match.ts';

export const legal = (delivery: Delivery) => !delivery.extras?.wides && !delivery.extras?.noballs;
export const isDismissal = (wicket: Wicket) => wicket.kind !== 'retired hurt';
export const wicketCount = (delivery: Delivery) => (delivery.wickets ?? []).filter(isDismissal).length;

function quantity(count: number, unit: string) {
  return `${count} ${unit}${count === 1 ? '' : 's'}`;
}

export function overs(balls: number, per = 6) {
  return `${Math.floor(balls / per)}.${balls % per}`;
}

export function clampCursor(match: Match, cursor: number) {
  const index = Number.isFinite(cursor) ? Math.floor(cursor) : 0;
  return Math.max(0, Math.min(match.deliveries.length, index));
}

export function stateAt(match: Match, cursor: number): State {
  let { runs, wickets, balls } = match.start;
  for (const delivery of match.deliveries.slice(0, clampCursor(match, cursor))) {
    runs += delivery.runs.total;
    wickets += wicketCount(delivery);
    if (legal(delivery)) balls++;
  }
  const ballsRemaining = Math.max(0, match.totalBalls - balls);
  const runsNeeded = Math.max(0, match.target - runs);
  const finished = runsNeeded === 0 || wickets >= 10 || ballsRemaining === 0;
  let result = null;
  if (finished) {
    if (runsNeeded === 0) result = `${match.batting} won by ${quantity(10 - wickets, 'wicket')}`;
    else if (runs === match.target - 1) result = 'Match tied';
    else result = `${match.defending} won by ${quantity(match.target - 1 - runs, 'run')}`;
  }
  return {
    runs, wickets, balls, ballsRemaining, runsNeeded, finished, result,
    requiredRate: finished ? null : runsNeeded * match.ballsPerOver / ballsRemaining,
    currentRate: balls ? runs * match.ballsPerOver / balls : null
  };
}

export function ballLabel(match: Match, cursor: number) {
  const index = clampCursor(match, cursor);
  if (index === 0) return overs(match.start.balls, match.ballsPerOver);
  const delivery = match.deliveries[index - 1];
  const previous = stateAt(match, index - 1);
  const ordinal = previous.balls - delivery.over * match.ballsPerOver + 1;
  const extra = delivery.extras?.wides ? ' wd' : delivery.extras?.noballs ? ' nb' : '';
  return `${delivery.over}.${ordinal}${extra}`;
}

export function chip(delivery: Delivery) {
  if (wicketCount(delivery)) return 'W';
  const extras = delivery.extras;
  if (extras?.wides) return `${extras.wides}wd`;
  if (extras?.noballs) {
    const other = delivery.runs.total - extras.noballs;
    return `${extras.noballs}nb${other ? `+${other}` : ''}`;
  }
  if (extras?.byes) return `${extras.byes}b`;
  if (extras?.legbyes) return `${extras.legbyes}lb`;
  return String(delivery.runs.total);
}

export function describe(delivery: Delivery) {
  const dismissals = delivery.wickets?.map(wicket => {
    if (!isDismissal(wicket)) return `${wicket.player_out} retired hurt`;
    const fielders = wicket.fielders?.map(fielder => fielder.name).join(', ');
    return `${wicket.player_out} dismissed (${wicket.kind}${fielders ? `, ${fielders}` : ''})`;
  });
  const extras = delivery.extras;
  const parts = dismissals ?? [];
  if (extras?.wides) parts.push(`${quantity(extras.wides, 'wide')}`);
  if (extras?.noballs) parts.push(`no-ball, ${quantity(delivery.runs.total, 'team run')}`);
  else if (extras?.byes) parts.push(quantity(extras.byes, 'bye'));
  else if (extras?.legbyes) parts.push(quantity(extras.legbyes, 'leg bye'));
  if (extras?.penalty) parts.push(quantity(extras.penalty, 'penalty run'));
  const batterRuns = delivery.runs.batter;
  if (batterRuns && !extras?.noballs) parts.push(`${delivery.batter} · ${quantity(batterRuns, 'run')}`);
  if (!parts.length) parts.push(`${delivery.batter} · dot ball`);
  return `${parts.join(' · ')} · ${delivery.bowler} bowling`;
}

export function momentsAt(match: Match, cursor: number): Moment[] {
  const moments: Moment[] = [];
  let overStart = match.start.runs;
  let before = stateAt(match, 0);
  for (let i = 1; i <= clampCursor(match, cursor); i++) {
    const event = match.deliveries[i - 1];
    const after = stateAt(match, i);
    const overComplete = legal(event) && after.balls % match.ballsPerOver === 0;
    const dismissal = event.wickets?.find(isDismissal);
    let kind: Moment['kind'] | null = null;
    let title = '';
    if (after.finished) {
      kind = 'finish';
      title = after.result ?? 'Innings complete';
    } else if (dismissal) {
      kind = 'wicket';
      title = `${dismissal.player_out} is out`;
    } else if ([4, 6].includes(event.runs.batter) && !event.runs.non_boundary) {
      kind = 'boundary';
      title = `${event.runs.batter === 6 ? 'Six' : 'Four'} for ${event.batter}`;
    } else if (!legal(event)) {
      kind = 'extra';
      title = event.extras?.wides ? 'Wide delivery' : 'No-ball';
    } else if (overComplete) {
      kind = 'over';
      title = `${quantity(after.runs - overStart, 'run')} from over ${event.over + 1}`;
    }
    if (kind) moments.push({ id: event.id, cursor: i, kind, title, detail: describe(event), before, after, event });
    if (overComplete) overStart = after.runs;
    before = after;
  }
  return moments;
}

export function explanation(match: Match, state: State, level: Level) {
  if (state.finished) return `${state.result}. The replay has reached the end of the chase.`;
  const { runsNeeded, ballsRemaining, wickets } = state;
  if (level === 'beginner') {
    return `${match.batting} needs ${quantity(runsNeeded, 'run')} to win. It has ${ballsRemaining} valid deliveries left to score them.`;
  }
  if (level === 'casual') {
    return `${match.batting} needs ${runsNeeded} from ${ballsRemaining} balls with ${quantity(10 - wickets, 'wicket')} in hand. The required pace is ${state.requiredRate?.toFixed(2)} runs per over.`;
  }
  return `Target ${match.target}. Required rate ${state.requiredRate?.toFixed(2)} vs current rate ${state.currentRate?.toFixed(2) ?? '—'}. ${quantity(10 - wickets, 'wicket')} in hand with ${ballsRemaining} legal deliveries left.`;
}

export function evidenceAt(match: Match, cursor: number) {
  const index = clampCursor(match, cursor);
  return {
    matchId: match.id, batting: match.batting, defending: match.defending, target: match.target,
    start: { ...match.start }, state: stateAt(match, index), events: match.deliveries.slice(0, index),
    moments: momentsAt(match, index)
  };
}
