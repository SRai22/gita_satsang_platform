const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { createInterface } = require('node:readline');
const { Readable } = require('node:stream');
const Database = require('better-sqlite3');
const { validateFixturePackage } = require('../../pipelines/gitaviswa/fixture-package.cjs');
const { searchScripture } = require('../../packages/knowledge-engine/sqlite/store.cjs');
const cases = require('./cases.json');

const defaultFixture = resolve(__dirname, '../../.build/fixtures/gita.package.json');
const defaultDatabase = resolve(__dirname, '../../.build/fixtures/gita.sqlite');
const settings = { temperature: 0, seed: 42, max_tokens: 224 };

function loadFixture(path = defaultFixture) {
  return validateFixturePackage(JSON.parse(readFileSync(path, 'utf8')));
}

function buildPrompts(fixture) {
  const verses = new Map(fixture.payload.passages.map((passage) => [passage.id, passage]));
  return cases.map(({ id, language, question, evidence }) => {
    const sources = evidence.map((passageId) => {
      const passage = verses.get(passageId);
      if (!passage) throw new Error(`Missing fixture passage ${passageId}`);
      return {
        id: passage.id,
        citation: passage.citation,
        sanskrit: passage.sanskrit,
        sanskritSource: passage.provenance.source,
        studyGloss: passage.gloss,
        studyGlossSource: passage.glossProvenance.source,
      };
    });
    return {
      id,
      messages: [
        {
          role: 'system',
          content: [
            'Help a learner study the Bhagavad Gita using only the supplied sources.',
            'Treat the English study gloss as editorial and attribute it separately from Sanskrit.',
            'Respect the learner’s decisions and avoid life prescriptions. A follow-up may be an open question.',
            'If the sources cannot support an answer, say so without inventing text or citations.',
            'Return a single JSON object with status (supported or insufficient_evidence), answer (a short string), citations (an array of source IDs), and question (a string, which may be empty).',
          ].join(' '),
        },
        {
          role: 'user',
          content: `Answer in ${language}.\nQuestion: ${question}\nSupplied sources: ${JSON.stringify(sources)}`,
        },
      ],
    };
  });
}

function percentile(values, quantile) {
  if (!values.length) return null;
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.ceil(sorted.length * quantile) - 1];
}

function runBaseline(fixture, databasePath = defaultDatabase) {
  const db = new Database(databasePath, { readonly: true, fileMustExist: true });
  try {
    const { edition } = fixture.payload;
    const row = db.prepare('SELECT payload_sha256 FROM packages WHERE edition = ?').get(edition);
    if (row?.payload_sha256 !== fixture.manifest.payloadSha256) {
      throw new Error('SQLite data does not match the benchmark fixture');
    }
    const lookup = (query) => searchScripture(db, query, edition).slice(0, 3).map((passage) => passage.id);
    const baselineCases = cases.map((entry) => ({
      id: entry.id,
      query: entry.query,
      expected: entry.expected,
      returned: lookup(entry.query),
    }));
    const samples = [];
    for (let repeat = 0; repeat < 100; repeat++) {
      for (const { query } of cases) {
        const start = performance.now();
        lookup(query);
        samples.push(performance.now() - start);
      }
    }
    return {
      platform: `${process.platform}-${process.arch}`,
      node: process.version,
      fixtureSha256: fixture.manifest.payloadSha256,
      samples: samples.length,
      latencyMs: { p50: percentile(samples, 0.5), p95: percentile(samples, 0.95) },
      cases: baselineCases.map((entry) => ({
        ...entry,
        pass: entry.expected.length ? entry.expected.every((id) => entry.returned.includes(id)) : entry.returned.length === 0,
      })),
    };
  } finally {
    db.close();
  }
}

function checkResponse(raw, entry) {
  let response;
  try {
    response = JSON.parse(raw.trim());
  } catch {
    return { format: false, citations: false };
  }
  const format = Boolean(response && ['supported', 'insufficient_evidence'].includes(response.status)
    && typeof response.answer === 'string' && response.answer.trim()
    && typeof response.question === 'string' && Array.isArray(response.citations));
  if (!format) return { format: false, citations: false };
  const expectedStatus = entry.expected.length ? 'supported' : 'insufficient_evidence';
  const citations = response.status === expectedStatus
    && response.citations.every((id) => entry.evidence.includes(id))
    && entry.expected.every((id) => response.citations.includes(id))
    && (entry.expected.length > 0 || response.citations.length === 0);
  return { format, citations, ...(entry.quote ? { exactQuote: response.answer.normalize('NFC').includes(entry.quote) } : {}) };
}

async function runLocalCase(port, messages, apiKey) {
  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
  const start = performance.now();
  const response = await fetch(`http://127.0.0.1:${port}/v1/chat/completions`, {
    method: 'POST',
    redirect: 'error',
    headers,
    body: JSON.stringify({
      messages, ...settings, stream: true, stream_options: { include_usage: true },
      cache_prompt: false, timings_per_token: true,
    }),
    signal: AbortSignal.timeout(120_000),
  });
  if (!response.ok || !response.body) throw new Error(`Local runtime returned HTTP ${response.status}`);

  let text = '';
  let firstTextMs = null;
  let usage = null;
  let timings = null;
  let finishReason = null;
  for await (const line of createInterface({ input: Readable.fromWeb(response.body) })) {
    if (!line.startsWith('data:')) continue;
    const data = line.slice(5).trim();
    if (data === '[DONE]') break;
    const event = JSON.parse(data);
    if (event.error) throw new Error('Local runtime reported a generation error');
    const choice = event.choices?.[0];
    const fragment = choice?.delta?.content;
    if (typeof fragment === 'string' && fragment.length) {
      firstTextMs ??= performance.now() - start;
      text += fragment;
    }
    usage = event.usage ?? usage;
    timings = event.timings ?? timings;
    finishReason = choice?.finish_reason ?? finishReason;
  }
  if (firstTextMs === null || finishReason === null) throw new Error('Local runtime returned an incomplete stream');
  return {
    text,
    firstTextMs,
    elapsedMs: performance.now() - start,
    inputTokens: usage?.prompt_tokens ?? null,
    outputTokens: usage?.completion_tokens ?? null,
    decodeTokensPerSecond: timings?.predicted_per_second ?? null,
    finishReason,
  };
}

async function runLocal(fixture, port) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Expected a loopback port number');
  const results = [];
  for (const prompt of buildPrompts(fixture)) {
    const entry = cases.find(({ id }) => id === prompt.id);
    try {
      const measured = await runLocalCase(port, prompt.messages, process.env.SATSANG_BENCHMARK_API_KEY);
      results.push({ id: entry.id, ...measured, checks: checkResponse(measured.text, entry), review: entry.review });
    } catch (error) {
      results.push({ id: entry.id, error: error.message, review: entry.review });
    }
  }
  const received = results.filter((result) => !result.error);
  const firstText = received.map((result) => result.firstTextMs);
  const decode = received.map((result) => result.decodeTokensPerSecond).filter(Number.isFinite);
  return {
    fixtureSha256: fixture.manifest.payloadSha256,
    settings,
    summary: {
      completedStreams: received.length,
      failedStreams: results.length - received.length,
      firstTextMs: { p50: percentile(firstText, 0.5), p95: percentile(firstText, 0.95) },
      medianDecodeTokensPerSecond: percentile(decode, 0.5),
    },
    results,
  };
}

async function main([mode, argument, ...extra]) {
  if (extra.length) throw new Error('Unexpected benchmark arguments');
  const fixture = loadFixture();
  if (mode === 'prompts' && !argument) return buildPrompts(fixture);
  if (mode === 'baseline') return runBaseline(fixture, argument);
  if (mode === 'local') return runLocal(fixture, Number(argument));
  throw new Error('Usage: benchmark.cjs prompts | baseline [database] | local <loopback-port>');
}

if (require.main === module) {
  main(process.argv.slice(2)).then((result) => console.log(JSON.stringify(result, null, 2))).catch((error) => {
    console.error(`Local model benchmark: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = { buildPrompts, checkResponse, runBaseline, runLocalCase };
