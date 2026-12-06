import {geminiConfig} from '../server/config.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import handler from '../server/handler.mjs';

async function withApi(run) {
  const server = createServer((req, res) => void handler(req, res));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try { await run(`http://127.0.0.1:${server.address().port}`); }
  finally { await new Promise(resolve => server.close(resolve)); }
}

const input = JSON.stringify({ action: 'explain', cursor: 0, level: 'beginner' });

test('HTTP endpoint validates requests and degrades without credentials', async t => {
  const original = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  t.after(() => { if (original !== undefined) process.env.GEMINI_API_KEY = original; });
  await withApi(async url => {
    assert.equal((await fetch(url)).status, 405);
    assert.equal((await fetch(url, { method: 'POST', body: '{}' })).status, 415);
    const post = (body, headers = {}) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body });
    assert.equal((await post('{')).status, 400);
    assert.equal((await post(' '.repeat(8193))).status, 413);
    assert.equal((await post(JSON.stringify({ action: 'explain', cursor: 999, level: 'beginner' }))).status, 400);
    assert.equal((await post(input, { Origin: 'https://untrusted.example' })).status, 403);
    const result = await post(input, { Origin: url });
    assert.equal(result.status, 503);
    assert.match((await result.json()).error, /not configured/);
  });
});

test('same-origin API returns canonical evidence and enforces the per-client window', async t => {
  const original = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'test-only';
  t.after(() => {
    if (original === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = original;
  });
  const network = globalThis.fetch;
  let providerCalls = 0;
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (!String(url).startsWith('https://generativelanguage.googleapis.com/')) return network(url, init);
    providerCalls++;
    return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify({
      summary: 'There is a chase in progress.', why: 'Each delivery matters.', watch: 'Watch the scoring pace.',
      evidenceIds: ['current'], conceptIds: ['chase'],
    }) }] } }] });
  });
  await withApi(async url => {
    const post = () => network(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: url }, body: input });
    for (let i = 0; i < 12; i++) {
      const response = await post();
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      const { result } = await response.json();
      assert.equal(result.evidence[0].cursor, 0);
      assert.equal(result.evidence[0].id, 'current');
      assert.ok(!JSON.stringify(result).includes('test-only'));
    }
    const limited = await post();
    assert.equal(limited.status, 429);
    assert.equal(limited.headers.get('retry-after'), '60');
    assert.equal(providerCalls, 12);
  });
});

test('local and deployed Gemini configuration normalizes blank and resource-style settings', () => {
  assert.deepEqual(geminiConfig({}), {key:'',model:'gemini-2.5-flash'});
  assert.equal(geminiConfig({GEMINI_MODEL:'  '}).model,'gemini-2.5-flash');
  assert.deepEqual(geminiConfig({GEMINI_API_KEY:'  fixture  ',GEMINI_MODEL:' models/example-model '}),
    {key:'fixture',model:'example-model'});
});
