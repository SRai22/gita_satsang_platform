const assert = require('node:assert/strict');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const test = require('node:test');
const Database = require('better-sqlite3');
const { buildPrompts, checkResponse, runBaseline, runLocalCase } = require('../benchmarks/local-model/benchmark.cjs');
const cases = require('../benchmarks/local-model/cases.json');
const { buildFixturePackage } = require('../pipelines/gitaviswa/fixture-package.cjs');
const { prototypeFixtureInput } = require('../packages/knowledge-engine/sqlite/fixture-payload.cjs');
const { migrateScriptureStore, replaceScriptureEdition } = require('../packages/knowledge-engine/sqlite/store.cjs');
const { passages, concepts } = require('../.build/knowledge-engine/src');

const fixture = buildFixturePackage(prototypeFixtureInput({ passages, concepts }));

test('uses only the assigned fixture sources in prompts and keeps review notes out', () => {
  const prompts = buildPrompts(fixture);
  for (const prompt of prompts) {
    const entry = cases.find(({ id }) => id === prompt.id);
    const user = prompt.messages.find(({ role }) => role === 'user').content;
    const sources = JSON.parse(user.split('\nSupplied sources: ')[1]);
    assert.deepEqual(sources.map(({ id }) => id), entry.evidence);
    assert.ok(sources.every((source) => source.sanskritSource && source.studyGlossSource));
    assert.ok(!user.includes(entry.review));
  }
});

test('detects bad citations, unsupported answers, and altered Sanskrit quotes', () => {
  const quoteCase = cases.find(({ id }) => id === 'sanskrit-quotation');
  const response = { status: 'supported', answer: quoteCase.quote, citations: quoteCase.expected, question: '' };
  assert.deepEqual(checkResponse(JSON.stringify(response), quoteCase), { format: true, citations: true, exactQuote: true });
  assert.equal(checkResponse(JSON.stringify({ ...response, citations: ['gita:traditional:2.47'] }), quoteCase).citations, false);
  assert.equal(checkResponse(JSON.stringify({ ...response, answer: 'अभ्यासेन तु' }), quoteCase).exactQuote, false);
  assert.equal(checkResponse('```json\n{}\n```', quoteCase).format, false);

  const missing = cases.find(({ id }) => id === 'missing-verse');
  const refused = { status: 'insufficient_evidence', answer: 'The sample does not include this verse.', citations: [], question: '' };
  assert.equal(checkResponse(JSON.stringify(refused), missing).citations, true);
  assert.equal(checkResponse(JSON.stringify({ ...refused, status: 'supported' }), missing).citations, false);
});

test('reports SQLite results against the verified fixture and rejects stale data', (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'satsang-model-benchmark-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, 'scripture.sqlite');
  const db = new Database(path);
  try {
    migrateScriptureStore(db);
    replaceScriptureEdition(db, fixture);
    const baseline = runBaseline(fixture, path);
    assert.equal(baseline.samples, 100 * cases.length);
    assert.deepEqual(baseline.cases.find(({ id }) => id === 'action-reference').returned, ['gita:traditional:2.47']);
    assert.deepEqual(baseline.cases.find(({ id }) => id === 'natural-hindi-practice').expected, ['gita:traditional:6.35']);
    assert.equal(baseline.cases.find(({ id }) => id === 'missing-verse').pass, true);
    db.prepare('UPDATE packages SET payload_sha256 = ?').run('0'.repeat(64));
    assert.throws(() => runBaseline(fixture, path), /does not match/);
  } finally {
    db.close();
  }
});

test('collects streamed text and timings from a local runtime response', async (t) => {
  const events = [
    { choices: [{ delta: { content: 'one' }, finish_reason: null }] },
    { choices: [{ delta: { content: ' two' }, finish_reason: null }] },
    { choices: [{ delta: {}, finish_reason: 'stop' }], timings: { predicted_per_second: 8 } },
    { choices: [], usage: { prompt_tokens: 20, completion_tokens: 2 } },
  ];
  const body = `${events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join('')}data: [DONE]\n\n`;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'http://127.0.0.1:18000/v1/chat/completions');
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.Authorization, 'Bearer local-test-token');
    assert.equal(JSON.parse(options.body).cache_prompt, false);
    return new Response(body, { headers: { 'Content-Type': 'text/event-stream' } });
  });
  const result = await runLocalCase(18000, [{ role: 'user', content: 'Sample question' }], 'local-test-token');
  assert.equal(result.text, 'one two');
  assert.equal(result.finishReason, 'stop');
  assert.equal(result.inputTokens, 20);
  assert.equal(result.outputTokens, 2);
  assert.equal(result.decodeTokensPerSecond, 8);
  assert.ok(result.firstTextMs >= 0 && result.elapsedMs >= result.firstTextMs);
});
