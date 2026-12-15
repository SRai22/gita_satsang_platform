const assert = require('node:assert/strict');
const test = require('node:test');
const Database = require('better-sqlite3');
const { passages, concepts } = require('../.build/knowledge-engine/src');
const { buildStudyEvidence, checkStudyCandidate } = require('../.build/knowledge-engine/src/study-evidence');
const { buildFixturePackage } = require('../pipelines/gitaviswa/fixture-package.cjs');
const { prototypeFixtureInput } = require('../packages/knowledge-engine/sqlite/fixture-payload.cjs');
const {
  migrateScriptureStore, replaceScriptureEdition, searchScripture, relatedScripturePassages,
} = require('../packages/knowledge-engine/sqlite/store.cjs');

const fixture = buildFixturePackage(prototypeFixtureInput({ passages, concepts }));

function openFixture(t) {
  const db = new Database(':memory:');
  t.after(() => db.close());
  migrateScriptureStore(db);
  replaceScriptureEdition(db, fixture);
  return db;
}

function lookup(db, query) {
  return buildStudyEvidence(searchScripture(db, query), (id) => relatedScripturePassages(db, id));
}

function candidate(reference) {
  return { status: 'supported', claims: [{ text: 'An attributed study claim.', references: [reference] }] };
}

test('uses same-edition SQLite sources and separates one-hop shared concepts', (t) => {
  const db = openFixture(t);
  const packet = lookup(db, 'equanimity');
  assert.equal(packet.status, 'sources_found');
  assert.deepEqual(packet.sources.map(({ citation }) => citation), ['BG 2.48']);
  const [source] = packet.sources;
  assert.equal(source.edition, 'traditional');
  assert.equal(source.sanskrit.provenance.evidenceKind, 'scripture');
  assert.equal(source.studyGloss.provenance.evidenceKind, 'editorial_gloss');
  assert.equal(source.studyGloss.text, passages[1].gloss);
  assert.deepEqual(packet.related.map(({ citation }) => citation), ['BG 2.47', 'BG 6.35']);
  assert.deepEqual(packet.related[0].sharedConceptIds, ['concept:asakti', 'concept:karma']);
  assert.match(packet.studyQuestion, /\?$/);
});

test('abstains on a missing verse without traversing nearby concepts', (t) => {
  const db = openFixture(t);
  const packet = buildStudyEvidence(searchScripture(db, 'BG 18.66'), () => assert.fail('Unexpected related lookup'));
  assert.deepEqual(packet, { status: 'insufficient_evidence', sources: [], related: [], studyQuestion: null });
  assert.deepEqual(checkStudyCandidate(packet, candidate({ passageId: 'gita:traditional:18.66', kind: 'scripture' })), {
    status: 'evidence_only', reason: 'insufficient_evidence',
  });
});

test('bounds the packet and rejects unrelated or cross-edition neighbors', () => {
  const source = { ...passages[0], edition: 'traditional' };
  const matches = [source, ...['second', 'third', 'fourth'].map((id) => ({ ...source, id }))];
  const otherEdition = { ...source, id: 'foreign', edition: 'gitaviswa-701' };
  const unrelated = { ...source, id: 'unrelated', conceptIds: [] };
  const neighbors = ['first-link', 'second-link', 'third-link', 'fourth-link'].map((id) => ({ ...source, id }));
  const visited = [];
  const packet = buildStudyEvidence(matches, (id) => {
    visited.push(id);
    return [matches[3], otherEdition, unrelated, neighbors[0], neighbors[0], ...neighbors.slice(1)];
  });
  assert.deepEqual(packet.sources.map(({ passageId }) => passageId), [source.id, 'second', 'third']);
  assert.deepEqual(packet.related.map(({ passageId }) => passageId), ['first-link', 'second-link', 'third-link']);
  assert.deepEqual(visited, [source.id]);
  assert.throws(() => buildStudyEvidence([source, otherEdition], () => []), /single edition/);
});

test('projects only the trusted passage and provenance fields', () => {
  const data = {
    ...passages[0],
    edition: 'traditional',
    privateNote: 'Outside the study evidence',
    provenance: { ...passages[0].provenance, extra: 'Outside the study evidence' },
  };
  const text = JSON.stringify(buildStudyEvidence([data], () => []));
  assert.doesNotMatch(text, /Outside the study evidence/);
});

test('requires review of valid references and fails closed on invalid candidates', (t) => {
  const db = openFixture(t);
  const packet = lookup(db, 'BG 2.48');
  const valid = { passageId: 'gita:traditional:2.48', kind: 'scripture', quote: 'समत्वं योग उच्यते' };
  assert.deepEqual(checkStudyCandidate(packet, candidate(valid)), { status: 'needs_review' });

  const invalid = [
    candidate({ ...valid, passageId: 'gita:traditional:2.47' }),
    candidate({ ...valid, passageId: 'gita:traditional:18.66' }),
    candidate({ ...valid, kind: 'published_translation', quote: undefined }),
    candidate({ ...valid, kind: 'editorial_gloss' }),
    candidate({ ...valid, quote: 'समत्वं योग उच्यन्ते' }),
    { status: 'supported', claims: [{ text: 'No source.', references: [] }] },
    { status: 'insufficient_evidence', answer: 'An unsupported quotation.' },
    'unstructured output',
  ];
  for (const value of invalid) {
    assert.deepEqual(checkStudyCandidate(packet, value), { status: 'evidence_only', reason: 'invalid_candidate' });
  }
});
