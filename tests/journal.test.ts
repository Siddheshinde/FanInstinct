import assert from 'node:assert/strict';
import {test} from 'node:test';
import matchData from '../src/data/match.json' with {type: 'json'};
import {createTake, decodeEntry, laterEvidence, recommendConcept} from '../src/journal/model.ts';
import {evidence} from '../src/engine/evidence.ts';
import type {TakeInput} from '../src/journal/model.ts';
import type {Match} from '../src/types/match.ts';

const match: Match = matchData;
const input: TakeInput = {cursor:8, level:'casual', opinion:'The rate has eased.', choice:'refined',
  revised:'The over helped, but wickets still matter.', reasoning:'The required pace fell.',
  analysis:null, supportId:'over-14', opposeId:''};

test('manual and AI takes retain their own original claim, evidence and revision', () => {
  const current = evidence(match, input.cursor).facts.find(f => f.id === 'current')!;
  const manual = createTake(match, input, []);
  const ai = createTake(match, {...input, choice:'kept', analysis:{
    action:'challenge', assessment:'supported', support:[current], oppose:[], context:[],
    missing:['Field positions'], reasoning:'The pace eased.', reflection:'What else matters?'
  }}, []);
  assert.deepEqual(decodeEntry(JSON.stringify(manual), match, manual.id), manual);
  assert.equal(manual.review.support[0].id, 'over-14');
  assert.equal(manual.review.ai,null);
  assert.equal(ai.revised,input.opinion);
  assert.deepEqual(decodeEntry(JSON.stringify(ai), match, ai.id), ai);
});

test('saved data rejects corrupted scores or future evidence and gates later events', () => {
  const take = createTake(match,input,[]);
  assert.equal(laterEvidence(match,take,7),null);
  assert.equal(laterEvidence(match,take,8),null);
  assert.equal(laterEvidence(match,take,9)?.deliveries,1);
  assert.equal(decodeEntry('{',match,take.id),null);
  take.review.support[0] = {...take.review.support[0],cursor:19};
  assert.equal(decodeEntry(JSON.stringify(take),match,take.id),null);
  take.snapshot.runs++;
  assert.equal(decodeEntry(JSON.stringify(take),match,take.id),null);
});

test('learning suggestions reflect level and only previously explored concepts', () => {
  const first = recommendConcept(match,0,'beginner',[]);
  assert.notEqual(first, recommendConcept(match,0,'expert',[]));
  const seen = {kind:'concept' as const, id:'test', concept:first, cursor:0, createdAt:new Date().toISOString()};
  assert.notEqual(first,recommendConcept(match,0,'beginner',[seen]));
  assert.equal(first,recommendConcept(match,0,'beginner',[{...seen,cursor:1}]));
});
