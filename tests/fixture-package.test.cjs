const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const test = require('node:test');
const { concepts, passages } = require('../.build/knowledge-engine/src');
const { buildFixturePackage, validateFixturePackage } = require('../pipelines/gitaviswa/fixture-package.cjs');
const { main: runFixtureCommand } = require('../pipelines/gitaviswa/package-fixtures.cjs');

function syntheticVerse(chapter, verse, canonical = true) {
  const ref = `${chapter}.${verse}`;
  const provenance = { source: 'Synthetic test record', version: 'test-1', evidenceKind: 'scripture', rights: 'pending' };
  return {
    id: `BG_${ref}`,
    ref,
    chapter,
    verse,
    canonical,
    sanskrit: [`Synthetic text for ${ref}`],
    gloss: 'Synthetic study gloss',
    conceptIds: ['concept:test'],
    provenance,
    glossProvenance: { ...provenance, evidenceKind: 'editorial_gloss' },
  };
}

function syntheticInput(verses = [syntheticVerse(13, 2)]) {
  return {
    edition: 'gitaviswa-701',
    concepts: [
      { id: 'concept:test', label: 'Test concept', aliases: ['beta', 'alpha'] },
      { id: 'concept:other', label: 'Another test concept', aliases: [] },
    ],
    verses,
  };
}

test('the fixture commands build, validate, and recreate the current offline sample package', (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'gita-fixture-test-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const first = join(directory, 'first.json');
  const second = join(directory, 'second.json');

  runFixtureCommand(['build', first]);
  runFixtureCommand(['build', second]);
  runFixtureCommand(['check', first]);
  const bytes = readFileSync(first, 'utf8');
  assert.equal(bytes, readFileSync(second, 'utf8'));
  const { manifest, payload } = JSON.parse(bytes);
  assert.equal(manifest.purpose, 'prototype-fixture');
  assert.equal(manifest.passageCount, 3);
  assert.equal(manifest.conceptCount, concepts.length);
  assert.deepEqual(payload.concepts.map((concept) => concept.id), concepts.map((concept) => concept.id).sort());
  assert.deepEqual(payload.passages.map((passage) => passage.id), passages.map((passage) => passage.id));
  for (const [index, passage] of payload.passages.entries()) {
    const original = passages[index];
    assert.equal(passage.sourceId, original.id);
    assert.equal(passage.traditionalId, original.id);
    assert.equal(passage.sanskrit, original.sanskrit);
    assert.equal(passage.gloss, original.gloss);
    assert.deepEqual(passage.conceptIds, [...original.conceptIds].sort());
    assert.deepEqual(passage.provenance, original.provenance);
    assert.deepEqual(passage.glossProvenance, original.glossProvenance);
  }

  payload.passages[0].gloss = 'Modified content';
  writeFileSync(first, JSON.stringify({ manifest, payload }));
  assert.throws(() => runFixtureCommand(['check', first]), /Fixture package SHA-256 mismatch/);
});

test('the chapter 13 opening question retains its source identity and has no traditional alias', () => {
  const input = syntheticInput([syntheticVerse(14, 1), syntheticVerse(13, 35), syntheticVerse(13, 1, false), syntheticVerse(13, 2)]);
  const result = buildFixturePackage(input);
  assert.deepEqual(result.payload.passages.map(({ id, sourceId, ref, traditionalId }) => ({ id, sourceId, ref, traditionalId })), [
    { id: 'gita:gitaviswa-701:13.1', sourceId: 'BG_13.1', ref: '13.1', traditionalId: null },
    { id: 'gita:gitaviswa-701:13.2', sourceId: 'BG_13.2', ref: '13.2', traditionalId: 'gita:traditional:13.1' },
    { id: 'gita:gitaviswa-701:13.35', sourceId: 'BG_13.35', ref: '13.35', traditionalId: 'gita:traditional:13.34' },
    { id: 'gita:gitaviswa-701:14.1', sourceId: 'BG_14.1', ref: '14.1', traditionalId: 'gita:traditional:14.1' },
  ]);
  const traditional = buildFixturePackage({
    ...syntheticInput([{ ...syntheticVerse(13, 1), id: 'gita:traditional:13.1' }]),
    edition: 'traditional',
  });
  assert.equal(traditional.payload.passages[0].id, result.payload.passages[1].traditionalId);
  assert.notEqual(traditional.payload.passages[0].id, result.payload.passages[0].id);

  const reversed = structuredClone(input);
  reversed.verses.reverse();
  reversed.concepts[0].aliases.reverse();
  reversed.concepts.reverse();
  assert.equal(JSON.stringify(buildFixturePackage(reversed)), JSON.stringify(result));
  assert.deepEqual(validateFixturePackage(JSON.parse(JSON.stringify(result))), result);
});

test('the importer rejects ambiguous coordinates, dangling references, and missing provenance', () => {
  assert.throws(() => buildFixturePackage(syntheticInput([syntheticVerse(13, 2), syntheticVerse(13, 2)])), /Duplicate verse reference/);
  assert.throws(() => buildFixturePackage(syntheticInput([{ ...syntheticVerse(13, 2), ref: '13.1' }])), /disagree with verse coordinates/);
  assert.throws(() => buildFixturePackage(syntheticInput([syntheticVerse(13, 1)])), /Unexpected canonical flag/);
  assert.throws(() => buildFixturePackage(syntheticInput([syntheticVerse(13, 36)])), /Verse number is out of range/);
  assert.throws(() => buildFixturePackage(syntheticInput([{ ...syntheticVerse(13, 2), conceptIds: ['concept:absent'] }])), /Unknown concept/);
  assert.throws(() => buildFixturePackage(syntheticInput([{ ...syntheticVerse(13, 2), provenance: undefined }])), /provenance must be an object/);
  assert.throws(() => buildFixturePackage(syntheticInput([{
    ...syntheticVerse(13, 2),
    glossProvenance: { ...syntheticVerse(13, 2).glossProvenance, evidenceKind: 'published_translation' },
  }])), /glossProvenance must describe editorial_gloss/);
});

test('the package validator rejects false manifest metadata and changed numbering aliases', () => {
  const result = buildFixturePackage(syntheticInput());
  assert.throws(() => validateFixturePackage({ ...result, manifest: { ...result.manifest, formatVersion: 2 } }), /Unsupported/);
  assert.throws(() => validateFixturePackage({ ...result, manifest: { ...result.manifest, passageCount: 2 } }), /does not match/);
  const changed = structuredClone(result);
  changed.payload.passages[0].traditionalId = 'gita:traditional:13.2';
  assert.throws(() => validateFixturePackage(changed), /does not match/);
});
