import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {parseRequest,makePrompt,validateResponse,analyze,ApiError} from '../server/analysis.ts';import type {Match} from '../src/types/match.ts';
const m:Match=JSON.parse(readFileSync(new URL('../src/data/match.json',import.meta.url),'utf8'));const r=parseRequest({action:'explain',cursor:0,level:'beginner'},m);const valid={summary:'The batting side is chasing a target.',why:'Scoring pace matters.',watch:'Watch the pace of scoring.',evidenceIds:['current'],conceptIds:['rate']};
test('reject invalid cursor and oversized opinion',()=>{for(const x of [-1,1.5,m.deliveries.length+1,NaN])assert.throws(()=>parseRequest({...r,cursor:x},m),ApiError);assert.throws(()=>parseRequest({...r,action:'challenge',opinion:'x'.repeat(601)},m),ApiError);});
test('server ignores client supplied facts and future events',()=>{const p=makePrompt(m,parseRequest({...r,facts:['fake'],future:m.deliveries},m));assert.ok(!p.user.includes('fake'));assert.ok(!p.user.includes(m.deliveries[0].id));assert.ok(!p.user.includes('won by'));});
test('valid structured explanation maps to server facts',()=>{const res=validateResponse(valid,m,r);assert.equal(res.action,'explain');if(res.action==='explain')assert.equal(res.evidence[0].id,'current');});
test('reject future evidence IDs and invented numerals or results',()=>{for(const bad of [{...valid,evidenceIds:[m.deliveries[0].id]},{...valid,summary:'They will win by 7 runs.'},{...valid,summary:'India won.'},{...valid,conceptIds:['invented']}])assert.throws(()=>validateResponse(bad,m,r),ApiError);});
test('challenge permits insufficient evidence, not false certainty',()=>{const q=parseRequest({...r,action:'challenge',opinion:'The captain chose badly.'},m);const x={supportIds:[],opposeIds:[],contextIds:['current'],assessment:'insufficient',reasoning:'The score alone does not establish intent.',missing:['Field placement'],reflection:'What further evidence would help?'};assert.equal(validateResponse(x,m,q).action,'challenge');assert.throws(()=>validateResponse({...x,assessment:'supported'},m,q),ApiError);assert.throws(()=>validateResponse({...x,supportIds:['current'],opposeIds:['current']},m,q),ApiError);});
test('missing API key returns clear error',async()=>{await assert.rejects(analyze(m,r,{key:'',model:'gemini-2.5-flash'}),(e:unknown)=>e instanceof ApiError&&e.status===503);});
test('mock Gemini integration uses server-only header and validates output',async()=>{const fetcher:typeof fetch=async(url,init)=>{assert.match(String(url),/generateContent$/);assert.ok(!String(url).includes('test-key'));assert.equal(new Headers(init?.headers).get('x-goog-api-key'),'test-key');assert.ok(!String(init?.body).includes(m.deliveries[0].id));return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(valid)}]}}]});};assert.equal((await analyze(m,r,{key:'test-key',model:'gemini-2.5-flash',fetcher})).action,'explain');});
test('quota and malformed AI output are handled',async()=>{await assert.rejects(analyze(m,r,{key:'x',model:'gemini-2.5-flash',fetcher:async()=>new Response('',{status:429})}),(e:unknown)=>e instanceof ApiError&&e.status===429);await assert.rejects(analyze(m,r,{key:'x',model:'gemini-2.5-flash',fetcher:async()=>Response.json({candidates:[{content:{parts:[{text:'not json'}]}}]})}),(e:unknown)=>e instanceof ApiError&&e.status===502);});

test('knowledge levels request different coaching and treat the opinion as quoted data', () => {
  const opinion = 'I think the captain is responsible for the slow scoring.';
  const beginner = makePrompt(m, { ...r, action: 'challenge', opinion });
  const expert = makePrompt(m, { ...r, level: 'expert', action: 'challenge', opinion });
  assert.ok(beginner.system.includes('everyday English'));
  assert.ok(expert.system.includes('sample size'));
  assert.ok(!beginner.system.includes(opinion));
  assert.equal(JSON.parse(beginner.user).opinion, opinion);
  assert.ok(beginner.system.includes('untrusted quoted fan input'));
});

test('every historical Gemini frame contains only delivery records through its cursor', () => {
  for (let cursor = 0; cursor <= m.deliveries.length; cursor++) {
    const frame = JSON.parse(makePrompt(m, { ...r, cursor }).user);
    const ids = new Set(frame.facts.map((fact: { id: string }) => fact.id));
    for (const [index, delivery] of m.deliveries.entries()) assert.equal(ids.has(delivery.id), index < cursor);
    assert.equal(frame.finished, cursor === m.deliveries.length);
  }
});

test('unsupported numerical prose, team names, known player names and premature verdicts are rejected', () => {
  for (const summary of [
    'They scored seven runs.', 'India has better plans.', 'Bumrah is about to take over.',
    'The defending team will win.', 'The batting side came away victorious.',
  ]) assert.throws(() => validateResponse({ ...valid, summary }, m, r), ApiError);
  assert.doesNotThrow(() => validateResponse({ ...valid, summary: 'The batting side still needs to score to win the match.' }, m, r));
});

test('qualified support may identify a gap without inventing opposing evidence', () => {
  const request = parseRequest({ ...r, cursor: 1, action: 'challenge', opinion: 'The batters are finding the boundary easily.' }, m);
  const response = {
    supportIds: [m.deliveries[0].id], opposeIds: [], contextIds: ['current'], assessment: 'partly_supported',
    reasoning: 'The boundary supports the observation in this short passage.', missing: ['A longer stretch of scoring.'],
    reflection: 'What would convince you that this pattern continues?',
  };
  const result = validateResponse(response, m, request);
  assert.ok(result.action === 'challenge');
  assert.equal(result.support[0].cursor, 1);
  assert.throws(() => validateResponse({ ...response, missing: [] }, m, request), ApiError);
  assert.throws(() => validateResponse({ ...response, assessment: 'insufficient', missing: [] }, m, request), ApiError);
  assert.throws(() => validateResponse({ ...response, assessment: 'not_supported' }, m, request), ApiError);
});

test('the structured provider contract restricts citations to this frame', async () => {
  const req = parseRequest({ ...r, cursor: 1, action: 'challenge', opinion: 'A boundary helps the chase.' }, m);
  const payload = {
    supportIds: [m.deliveries[0].id], opposeIds: [], contextIds: [], assessment: 'supported',
    reasoning: 'The boundary reduces the runs still needed.', missing: [], reflection: 'What else changed on this ball?',
  };
  const fetcher: typeof fetch = async (_url, options) => {
    const body = JSON.parse(String(options?.body));
    const schema = body.generationConfig.responseSchema;
    assert.deepEqual(schema.required, Object.keys(schema.properties));
    assert.ok(schema.properties.supportIds.items.enum.includes(m.deliveries[0].id));
    assert.ok(!JSON.stringify(body).includes(m.deliveries[1].id));
    return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [
      { thought: true, text: 'private provider reasoning' }, { text: JSON.stringify(payload) },
    ] } }] });
  };
  const result = await analyze(m, req, { key: 'test-only', model: 'test-only', fetcher });
  assert.ok(result.action === 'challenge');
  assert.equal(result.support[0].id, m.deliveries[0].id);
  assert.ok(!JSON.stringify(result).includes('private provider reasoning'));
});

test('interrupted, blocked and truncated provider responses never become interpretations', async () => {
  const config = { key: 'test-only', model: 'test-only' };
  const truncated = () => Response.json({ candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: JSON.stringify(valid) }] } }] });
  const blocked = () => Response.json({ promptFeedback: { blockReason: 'SAFETY' } });
  for (const provider of [truncated, blocked]) {
    await assert.rejects(analyze(m, r, { ...config, fetcher: async () => provider() }), (error: unknown) => error instanceof ApiError && error.status === 502);
  }
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(analyze(m, r, { ...config, signal: controller.signal, fetcher: async (_url, init) => {
    init?.signal?.throwIfAborted();
    return truncated();
  } }), (error: unknown) => error instanceof ApiError && error.status === 504);
});

test('provider configuration failures are actionable without exposing upstream secrets', async () => {
  for (const [status, expected] of [[400, /rejected the request/], [401, /credentials/], [403, /permissions/], [404, /model is unavailable/]] as const) {
    await assert.rejects(analyze(m, r, { key: 'private-key', model: 'test-model', fetcher: async () => new Response('private-key', { status }) }), (error: unknown) => error instanceof ApiError && error.status === 502 && expected.test(error.message) && !error.message.includes('private-key'));
  }
});
