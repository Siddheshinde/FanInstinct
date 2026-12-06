import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {stateAt,legal,ballLabel,momentsAt,explanation,clampCursor} from '../src/engine/match.ts';import {evidence,rateSeries,ruleKeys} from '../src/engine/evidence.ts';import type {Match,Delivery} from '../src/types/match.ts';
const m:Match=JSON.parse(readFileSync(new URL('../src/data/match.json',import.meta.url),'utf8'));
const at=(balls:number)=>{for(let i=0;i<=m.deliveries.length;i++)if(stateAt(m,i).balls===balls)return stateAt(m,i);throw Error('missing state')};
test('replay starts at 14 overs or full chase start',()=>{assert.equal(stateAt(m,0).runs,m.start.runs);assert.equal(stateAt(m,0).balls,m.start.balls);assert.equal(m.target,177);});
test('historical over checkpoints',()=>{for(const [balls,runs,wickets] of [[84,123,4],[90,147,4],[96,151,4],[102,155,5],[108,157,6],[114,161,6],[120,169,8]]){const s=at(balls);assert.equal(s.runs,runs);assert.equal(s.wickets,wickets);}});
test('final result, null terminal rate',()=>{const s=stateAt(m,m.deliveries.length);assert.equal(s.result,'India won by 7 runs');assert.equal(s.requiredRate,null);assert.equal(s.ballsRemaining,0);assert.equal(s.finished,true);});
test('wides and no-balls add runs but not legal deliveries',()=>{const d:Delivery={id:'test',over:0,batter:'A',nonStriker:'B',bowler:'C',runs:{batter:2,extras:1,total:3},extras:{noballs:1}};assert.equal(legal(d),false);const fake={...m,start:{runs:0,wickets:0,balls:0},deliveries:[d]};assert.equal(stateAt(fake,1).balls,0);assert.equal(stateAt(fake,1).runs,3);assert.ok(ruleKeys(d).includes('noBall'));});
test('historical wides do not consume balls',()=>{const index=m.deliveries.findIndex(d=>d.extras?.wides);assert.ok(index>=0);const a=stateAt(m,index),b=stateAt(m,index+1);assert.equal(b.balls,a.balls);assert.ok(b.runs>a.runs);assert.match(ballLabel(m,index+1),/wd/);});
test('every delivery has consistent totals and unique IDs',()=>{const ids=new Set();for(const d of m.deliveries){assert.equal(d.runs.total,d.runs.batter+d.runs.extras);assert.ok(!ids.has(d.id));ids.add(d.id);}});
test('clamping and rewind are deterministic',()=>{assert.equal(clampCursor(m,-1),0);assert.equal(clampCursor(m,999999),m.deliveries.length);assert.deepEqual(stateAt(m,3),stateAt(m,3));assert.equal(stateAt(m,NaN).runs,m.start.runs);});
test('all evidence, moments and graphs respect replay cursor',()=>{for(let i=0;i<=m.deliveries.length;i++){const e=evidence(m,i);assert.ok(e.facts.every(f=>f.cursor<=i));assert.ok(momentsAt(m,i).every(x=>x.cursor<=i));assert.equal(rateSeries(m,i).length,i+1);if(i<m.deliveries.length){assert.ok(!e.facts.some(f=>f.id===m.deliveries[i].id));assert.equal(e.current.result,null);}}});
test('knowledge levels generate different factual summaries',()=>{const s=stateAt(m,0);assert.notEqual(explanation(m,s,'beginner'),explanation(m,s,'expert'));assert.match(explanation(m,s,'beginner'),/valid deliveries/);});

test('retired hurt leaves wickets intact and a non-striker run-out counts', () => {
  const delivery = {...m.deliveries[0], runs:{batter:0,extras:0,total:0}};
  const retired = {...delivery,wickets:[{kind:'retired hurt',player_out:delivery.batter}]};
  const runOut = {...delivery,wickets:[{kind:'run out',player_out:delivery.nonStriker}]};
  const fixture = {...m,deliveries:[retired,runOut]};
  assert.equal(stateAt(fixture,1).wickets,m.start.wickets);
  assert.equal(stateAt(fixture,2).wickets,m.start.wickets+1);
  assert.ok(evidence(fixture,2).facts.some(f=>f.text.includes(delivery.nonStriker)&&f.text.includes('Dismissed in this excerpt')));
});
