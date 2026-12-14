const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const Database = require('better-sqlite3');
const test = require('node:test');
const { concepts, passages } = require('../.build/knowledge-engine/src');
const { buildFixturePayload, createFixtureManifest, prototypeFixtureInput } = require('../packages/knowledge-engine/sqlite/fixture-payload.cjs');
const {
  migrateScriptureStore, replaceScriptureEdition, searchScripture,
  listScripturePassages, listScriptureConcepts, relatedScripturePassages,
} = require('../packages/knowledge-engine/sqlite/store.cjs');
const { buildFixturePackage } = require('../pipelines/gitaviswa/fixture-package.cjs');
const { main: runFixtureCommand } = require('../pipelines/gitaviswa/package-fixtures.cjs');
const { main: runSqliteCommand } = require('../pipelines/gitaviswa/sqlite-fixtures.cjs');

function temporaryDirectory(t) {
  const directory = mkdtempSync(join(tmpdir(), 'gita-sqlite-test-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  return directory;
}

function inMemoryDatabase(t) {
  const db = new Database(':memory:');
  t.after(() => db.close());
  return db;
}

function syntheticPackage(edition, rows) {
  const provenance = { source: 'Synthetic test record', version: 'test-1', evidenceKind: 'scripture', rights: 'pending' };
  return buildFixturePackage({
    edition,
    concepts: [{ id: 'concept:test', label: 'Test concept', aliases: ['synonym'] }],
    verses: rows.map(({ verse, canonical = true, gloss }) => ({
      id: edition === 'traditional' ? `gita:traditional:13.${verse}` : `BG_13.${verse}`,
      ref: `13.${verse}`,
      chapter: 13,
      verse,
      canonical,
      sanskrit: ['Synthetic test text'],
      gloss,
      conceptIds: ['concept:test'],
      provenance,
      glossProvenance: { ...provenance, evidenceKind: 'editorial_gloss' },
    })),
  });
}

test('imports the verified fixture package and reopens it for offline citation and concept search', (t) => {
  const directory = temporaryDirectory(t);
  const input = join(directory, 'fixture.json');
  const filename = join(directory, 'scripture.sqlite');
  const search = (query) => JSON.parse(runSqliteCommand(['search', query, 'traditional', filename]));
  runFixtureCommand(['build', input]);
  assert.match(runSqliteCommand(['import', input, filename]), /Imported 3 traditional verses .*schema 2/);
  assert.match(runSqliteCommand(['import', input, filename]), /Already indexed 3 traditional verses/);

  const [found] = search('bg 2.47');
  assert.equal(search('2.47').length, 1);
  assert.equal(found.id, 'gita:traditional:2.47');
  assert.equal(found.sanskrit, passages[0].sanskrit);
  assert.equal(found.gloss, passages[0].gloss);
  assert.deepEqual(found.provenance, passages[0].provenance);
  assert.deepEqual(found.glossProvenance, passages[0].glossProvenance);
  assert.deepEqual(found.conceptIds, [...passages[0].conceptIds].sort());
  assert.deepEqual(search('equanimity').map((passage) => passage.ref), ['2.48']);
  assert.deepEqual(search('abhyasa').map((passage) => passage.ref), ['6.35']);
  assert.deepEqual(search('अभ्यासेन').map((passage) => passage.ref), ['6.35']);
  assert.deepEqual(search('BG 2.99'), []);
  assert.deepEqual(search('??? * "'), []);

  const db = new Database(filename, { readonly: true });
  try {
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
    assert.equal(db.prepare('SELECT count(*) AS count FROM passage_fts').get().count, 3);
  } finally {
    db.close();
  }
});

test('the bundled reader seed matches the desktop package and exposes its catalog and related verses', (t) => {
  const directory = temporaryDirectory(t);
  const packagePath = join(directory, 'fixture.json');
  runFixtureCommand(['build', packagePath]);
  const exported = JSON.parse(readFileSync(packagePath, 'utf8'));
  const payload = buildFixturePayload(prototypeFixtureInput({ concepts, passages }));
  const sha256 = createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  const manifest = createFixtureManifest(payload, sha256);
  assert.deepEqual({ manifest, payload }, exported);

  const db = inMemoryDatabase(t);
  migrateScriptureStore(db);
  assert.equal(replaceScriptureEdition(db, { manifest, payload }), true);
  assert.equal(replaceScriptureEdition(db, exported), false);
  assert.deepEqual(listScripturePassages(db).map((passage) => passage.id), passages.map((passage) => passage.id));
  assert.ok(listScriptureConcepts(db).some((concept) => concept.label === 'Samatva'));
  assert.deepEqual(relatedScripturePassages(db, 'gita:traditional:2.47').map((passage) => passage.ref), ['2.48', '6.35']);
});

test('the full-text migration indexes existing version 1 passages in the same database', (t) => {
  const db = inMemoryDatabase(t);
  assert.equal(migrateScriptureStore(db), 2);
  replaceScriptureEdition(db, syntheticPackage('traditional', [{ verse: 1, gloss: 'Migration marker' }]));

  // Version 1 has the same base tables, without the FTS table or its input view.
  db.exec('DROP TABLE passage_fts; DROP VIEW passage_search_content; PRAGMA user_version = 1');
  assert.throws(() => searchScripture(db, 'migration'), /Unsupported scripture schema version 1/);
  assert.equal(migrateScriptureStore(db), 2);
  assert.equal(db.prepare('PRAGMA user_version').get().user_version, 2);
  assert.deepEqual(searchScripture(db, 'migration').map((passage) => passage.id), ['gita:traditional:13.1']);
  assert.deepEqual(searchScripture(db, 'synonym').map((passage) => passage.id), ['gita:traditional:13.1']);
});

test('edition-specific lookup preserves the chapter 13 variant and isolates replacements', (t) => {
  const db = inMemoryDatabase(t);
  migrateScriptureStore(db);
  replaceScriptureEdition(db, syntheticPackage('traditional', [{ verse: 1, gloss: 'Traditional marker' }]));
  replaceScriptureEdition(db, syntheticPackage('gitaviswa-701', [
    { verse: 1, canonical: false, gloss: 'Opening question' },
    { verse: 2, gloss: 'Numbered verse' },
  ]));
  const [traditional] = searchScripture(db, '13.1');
  const [variant] = searchScripture(db, '13.1', 'gitaviswa-701');
  const [mapped] = searchScripture(db, '13.2', 'gitaviswa-701');
  assert.equal(traditional.id, 'gita:traditional:13.1');
  assert.equal(variant.sourceId, 'BG_13.1');
  assert.equal(variant.traditionalId, null);
  assert.equal(variant.canonical, false);
  assert.equal(mapped.traditionalId, traditional.id);

  const replacement = syntheticPackage('traditional', [{ verse: 2, gloss: 'Replacement marker' }]);
  assert.equal(replaceScriptureEdition(db, replacement), true);
  assert.equal(replaceScriptureEdition(db, replacement), false);
  assert.deepEqual(searchScripture(db, '13.1'), []);
  assert.deepEqual(searchScripture(db, 'traditional'), []);
  assert.equal(searchScripture(db, 'replacement')[0].ref, '13.2');
  assert.equal(searchScripture(db, 'opening', 'gitaviswa-701')[0].id, variant.id);
  assert.deepEqual(searchScripture(db, 'opening'), []);
});

test('a failed replacement rolls back package rows, passage data, and its search index', (t) => {
  const db = inMemoryDatabase(t);
  migrateScriptureStore(db);
  const original = syntheticPackage('traditional', [{ verse: 1, gloss: 'Original marker' }]);
  replaceScriptureEdition(db, original);
  db.exec(`CREATE TRIGGER reject_fixture_text BEFORE INSERT ON texts
    WHEN new.body = 'Rejected replacement' BEGIN SELECT raise(ABORT, 'Test write failure'); END`);
  const rejected = syntheticPackage('traditional', [{ verse: 2, gloss: 'Rejected replacement' }]);
  assert.throws(() => replaceScriptureEdition(db, rejected), /Test write failure/);
  assert.equal(searchScripture(db, 'original')[0].ref, '13.1');
  assert.deepEqual(searchScripture(db, '13.2'), []);
  assert.equal(replaceScriptureEdition(db, original), false);
});

test('invalid packages and unrelated or newer databases fail before writing scripture rows', (t) => {
  const directory = temporaryDirectory(t);
  const input = join(directory, 'fixture.json');
  const filename = join(directory, 'scripture.sqlite');
  runFixtureCommand(['build', input]);
  const invalid = JSON.parse(readFileSync(input, 'utf8'));
  invalid.payload.passages[0].gloss = 'Tampered text';
  writeFileSync(input, JSON.stringify(invalid));
  assert.throws(() => runSqliteCommand(['import', input, filename]), /SHA-256 mismatch/);
  assert.equal(existsSync(filename), false);

  const db = inMemoryDatabase(t);
  db.exec('CREATE TABLE learning_history (id TEXT)');
  assert.throws(() => migrateScriptureStore(db), /not an empty Satsang scripture database/);
  assert.equal(db.prepare('PRAGMA user_version').get().user_version, 0);
  assert.equal(db.prepare('SELECT name FROM sqlite_schema WHERE type = ?').get('table').name, 'learning_history');

  db.exec('DROP TABLE learning_history');
  migrateScriptureStore(db);
  db.exec('PRAGMA user_version = 3');
  assert.throws(() => migrateScriptureStore(db), /Unsupported scripture schema version 3/);
  assert.equal(db.prepare('PRAGMA user_version').get().user_version, 3);
});
