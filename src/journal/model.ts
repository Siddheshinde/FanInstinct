import {concepts, evidence} from '../engine/evidence.ts';
import type {ConceptKey, Fact} from '../engine/evidence.ts';
import {stateAt} from '../engine/match.ts';
import type {ChallengeResult} from '../types/analysis.ts';
import type {Level, Match} from '../types/match.ts';

export type Choice = 'kept' | 'refined' | 'reconsidered';
export const choices: Record<Choice, string> = {
  kept: 'Kept my take', refined: 'Partly revised', reconsidered: 'Reconsidered',
};

type Review = Pick<ChallengeResult, 'support' | 'oppose' | 'context'> & {
  ai: Pick<ChallengeResult, 'assessment' | 'reasoning' | 'missing' | 'reflection'> | null;
};
type Snapshot = {runs: number; wickets: number; balls: number; target: number; anchor: string};
type LaterNote = {cursor: number; text: string};

export type Take = {
  kind: 'take'; openingCall?: true; id: string; matchId: string; cursor: number; snapshot: Snapshot;
  level: Level; createdAt: string; original: string; choice: Choice; revised: string;
  reasoning: string; review: Review; concepts: ConceptKey[]; later: LaterNote | null;
};
export type Activity = {
  kind: 'concept' | 'moment'; id: string; cursor: number; createdAt: string; concept?: ConceptKey;
};
export type Entry = Activity | Take;
export type TakeInput = {
  openingCall?: true;
  cursor: number; level: Level; opinion: string; choice: Choice; revised: string; reasoning: string;
  analysis: ChallengeResult | null; supportId: string; opposeId: string;
};

export function prefix(match: Match) {
  return `faninstinct-journal-v1/${match.id}/${match.start.balls}/`;
}

function snapshot(match: Match, cursor: number): Snapshot {
  const {runs, wickets, balls} = stateAt(match, cursor);
  return {runs, wickets, balls, target: match.target, anchor: match.deliveries[cursor - 1]?.id ?? 'start'};
}

export function createTake(match: Match, input: TakeInput, activities: Activity[]): Take {
  const {cursor, level, choice, analysis} = input;
  const {facts, rules} = evidence(match, cursor);
  const find = (id: string) => facts.filter(fact => fact.id === id);
  const support = analysis?.support ?? find(input.supportId);
  const oppose = analysis?.oppose ?? find(input.opposeId);
  const context = analysis?.context ?? find('current').filter(fact =>
    ![...support, ...oppose].some(selected => selected.id === fact.id));
  const explored = rules.filter(key => activities.some(activity =>
    activity.kind === 'concept' && activity.concept === key && activity.cursor <= cursor));
  return {
    kind: 'take', ...(input.openingCall && {openingCall: true as const}), id: crypto.randomUUID(), matchId: match.id, cursor, snapshot: snapshot(match, cursor),
    level, createdAt: new Date().toISOString(), original: input.opinion.trim(), choice,
    revised: choice === 'kept' ? input.opinion.trim() : input.revised.trim(),
    reasoning: input.reasoning.trim(), review: {
      ai: analysis ? {
        assessment: analysis.assessment, reasoning: analysis.reasoning,
        missing: analysis.missing, reflection: analysis.reflection,
      } : null, support, oppose, context,
    },
    concepts: explored, later: null,
  };
}

export function laterEvidence(match: Match, take: Take, cursor: number) {
  if (cursor <= take.cursor || cursor > match.deliveries.length) return null;
  const current = stateAt(match, cursor);
  return {
    deliveries: cursor - take.cursor, runs: current.runs - take.snapshot.runs,
    wickets: current.wickets - take.snapshot.wickets, balls: current.balls - take.snapshot.balls,
    latest: match.deliveries[cursor - 1],
  };
}

const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const string = (value: unknown, max: number, optional = false): value is string =>
  typeof value === 'string' && value.length <= max && (optional || value.trim().length > 0);
const concept = (value: unknown): value is ConceptKey =>
  typeof value === 'string' && Object.hasOwn(concepts, value);
const position = (value: unknown, match: Match): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= match.deliveries.length;
const timestamp = (value: unknown): value is string =>
  typeof value === 'string' && value.length < 40 && Number.isFinite(Date.parse(value));

function reviewIsValid(value: unknown, match: Match, cursor: number): value is Review {
  if (!object(value)) return false;
  const available = new Map(evidence(match, cursor).facts.map(f => [f.id, f]));
  const validFacts = (items: unknown): items is Fact[] => Array.isArray(items) && items.length <= 12 &&
    items.every(f => {
      if (!object(f) || typeof f.id !== 'string') return false;
      const expected = available.get(f.id);
      return expected && expected.cursor === f.cursor && expected.label === f.label && expected.text === f.text;
    });
  if (!validFacts(value.support) || !validFacts(value.oppose) || !validFacts(value.context)) return false;
  if (value.ai === null) return true;
  const ai = value.ai;
  return object(ai) && string(ai.assessment, 32) &&
    ['supported','partly_supported','not_supported','insufficient'].includes(ai.assessment) &&
    string(ai.reasoning, 1200) && string(ai.reflection, 600) && Array.isArray(ai.missing) &&
    ai.missing.length <= 10 && ai.missing.every(item => string(item, 500));
}

export function decodeEntry(raw: string, match: Match, id: string): Entry | null {
  let value: unknown;
  try { value = JSON.parse(raw); } catch { return null; }
  if (!object(value) || !string(value.id, 128) || value.id !== id ||
      !timestamp(value.createdAt) || !position(value.cursor, match)) return null;
  if (value.kind === 'moment') {
    return value.id === `moment-${value.cursor}` ? value as Activity : null;
  }
  if (value.kind === 'concept') {
    return concept(value.concept) && value.id === `concept-${value.concept}-${value.cursor}`
      ? value as Activity : null;
  }
  if (value.kind !== 'take' || (value.openingCall !== undefined && value.openingCall !== true) || value.matchId !== match.id ||
      !['beginner','casual','expert'].includes(String(value.level)) ||
      typeof value.choice !== 'string' || !Object.hasOwn(choices, value.choice) ||
      !string(value.original, 600) || !string(value.revised, 600) || !string(value.reasoning, 600, true) ||
      !Array.isArray(value.concepts) || !value.concepts.every(concept) || !object(value.snapshot)) return null;
  const expected = snapshot(match, value.cursor);
  if (!Object.entries(expected).every(([key, entry]) => entry === (value.snapshot as Record<string, unknown>)[key])) return null;
  if (value.later !== null && !(object(value.later) && position(value.later.cursor, match) &&
      value.later.cursor > value.cursor && string(value.later.text, 600))) return null;
  return reviewIsValid(value.review, match, value.cursor) ? value as Take : null;
}

export function recommendConcept(match: Match, cursor: number, level: Level, activity: Activity[]) {
  const rules = evidence(match, cursor).rules;
  const seen = new Set(activity.filter(item => item.kind === 'concept' && item.cursor <= cursor).map(item => item.concept));
  const priority: ConceptKey[] = level === 'beginner' ? ['chase','over','rate'] : ['rate','over','chase'];
  const eventSpecific = rules.filter(key => !priority.includes(key));
  const ordered = [...eventSpecific, ...priority.filter(key => rules.includes(key))];
  return ordered.find(key => !seen.has(key)) ?? ordered[0];
}
