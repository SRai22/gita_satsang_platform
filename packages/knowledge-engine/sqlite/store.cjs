const migrations = require('./migrations.cjs');

const applicationId = 0x53415453;

function transaction(db, run) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = run();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // SQLite can already have rolled back after some write errors.
    }
    throw error;
  }
}

function migrateScriptureStore(db) {
  db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000');
  return transaction(db, () => {
    const { application_id: id } = db.prepare('PRAGMA application_id').get();
    const { user_version: version } = db.prepare('PRAGMA user_version').get();

    if (version === 0) {
      const existing = db.prepare("SELECT 1 FROM sqlite_schema WHERE name NOT GLOB 'sqlite_*' LIMIT 1").get();
      if (id !== 0 || existing) throw new Error('This is not an empty Satsang scripture database');
      db.exec(`PRAGMA application_id = ${applicationId}`);
    } else if (id !== applicationId) {
      throw new Error('Unrecognized scripture database');
    }
    if (version < 0 || version > migrations.length) throw new Error(`Unsupported scripture schema version ${version}`);

    for (let index = version; index < migrations.length; index += 1) {
      db.exec(migrations[index]);
      db.exec(`PRAGMA user_version = ${index + 1}`);
    }
    return migrations.length;
  });
}

function requireCurrentSchema(db) {
  const { application_id: id } = db.prepare('PRAGMA application_id').get();
  if (id !== applicationId) throw new Error('Unrecognized scripture database');
  const { user_version: version } = db.prepare('PRAGMA user_version').get();
  if (version !== migrations.length) throw new Error(`Unsupported scripture schema version ${version}`);
}

// The ingestion entry point validates the fixture package before passing it to the store.
function replaceScriptureEdition(db, { manifest, payload }) {
  requireCurrentSchema(db);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000');
  const { edition, passages, concepts } = payload;

  return transaction(db, () => {
    const previous = db.prepare('SELECT payload_sha256 FROM packages WHERE edition = ?').get(edition);
    if (previous?.payload_sha256 === manifest.payloadSha256) return false;

    db.prepare('DELETE FROM passage_fts WHERE passage_id IN (SELECT id FROM passages WHERE edition = ?)').run(edition);
    db.prepare('DELETE FROM packages WHERE edition = ?').run(edition);
    db.prepare(`INSERT INTO packages (edition, format_version, purpose, payload_sha256) VALUES (?, ?, ?, ?)`
    ).run(edition, manifest.formatVersion, manifest.purpose, manifest.payloadSha256);

    const putConcept = db.prepare('INSERT INTO concepts (edition, id, label) VALUES (?, ?, ?)');
    const putAlias = db.prepare('INSERT INTO concept_aliases (edition, concept_id, alias) VALUES (?, ?, ?)');
    for (const concept of concepts) {
      putConcept.run(edition, concept.id, concept.label);
      for (const alias of new Set(concept.aliases)) putAlias.run(edition, concept.id, alias);
    }

    const putPassage = db.prepare(`INSERT INTO passages
      (id, edition, source_id, ref, chapter, verse, canonical, traditional_id, citation)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    const putText = db.prepare(`INSERT INTO texts (passage_id, kind, body, source, source_version, rights)
      VALUES (?, ?, ?, ?, ?, ?)`);
    const linkConcept = db.prepare('INSERT INTO passage_concepts (passage_id, concept_id, edition) VALUES (?, ?, ?)');
    for (const passage of passages) {
      putPassage.run(passage.id, edition, passage.sourceId, passage.ref, passage.chapter, passage.verse,
        Number(passage.canonical), passage.traditionalId, passage.citation);
      for (const [body, provenance] of [[passage.sanskrit, passage.provenance], [passage.gloss, passage.glossProvenance]]) {
        putText.run(passage.id, provenance.evidenceKind, body, provenance.source, provenance.version, provenance.rights);
      }
      for (const conceptId of passage.conceptIds) linkConcept.run(passage.id, conceptId, edition);
    }

    db.prepare(`INSERT INTO passage_fts (passage_id, sanskrit, gloss, concept_terms)
      SELECT passage_id, sanskrit, gloss, concept_terms FROM passage_search_content WHERE edition = ?`).run(edition);
    return true;
  });
}

const selectPassages = `SELECT p.id, p.edition, p.source_id AS sourceId, p.ref, p.chapter, p.verse,
    p.canonical, p.traditional_id AS traditionalId, p.citation, scripture.body AS sanskrit, gloss.body AS gloss,
    (SELECT json_group_array(concept_id) FROM (
      SELECT concept_id FROM passage_concepts WHERE passage_id = p.id ORDER BY concept_id
    )) AS conceptIds,
    json_object('source', scripture.source, 'version', scripture.source_version,
      'evidenceKind', scripture.kind, 'rights', scripture.rights) AS provenance,
    json_object('source', gloss.source, 'version', gloss.source_version,
      'evidenceKind', gloss.kind, 'rights', gloss.rights) AS glossProvenance
  FROM passages AS p
  JOIN texts AS scripture ON scripture.passage_id = p.id AND scripture.kind = 'scripture'
  JOIN texts AS gloss ON gloss.passage_id = p.id AND gloss.kind = 'editorial_gloss'`;

function toPassage({ canonical, conceptIds, provenance, glossProvenance, ...fields }) {
  return {
    ...fields,
    canonical: Boolean(canonical),
    conceptIds: JSON.parse(conceptIds),
    provenance: JSON.parse(provenance),
    glossProvenance: JSON.parse(glossProvenance),
  };
}

function listScripturePassages(db, edition = 'traditional') {
  requireCurrentSchema(db);
  return db.prepare(`${selectPassages} WHERE p.edition = ? ORDER BY p.chapter, p.verse`).all(edition).map(toPassage);
}

function listScriptureConcepts(db, edition = 'traditional') {
  requireCurrentSchema(db);
  return db.prepare('SELECT id, label FROM concepts WHERE edition = ? ORDER BY label, id').all(edition);
}

function relatedScripturePassages(db, id, edition = 'traditional') {
  requireCurrentSchema(db);
  return db.prepare(`${selectPassages}
    WHERE p.edition = ? AND p.id <> ? AND EXISTS (
      SELECT 1 FROM passage_concepts AS candidate
      JOIN passage_concepts AS original ON original.edition = candidate.edition AND original.concept_id = candidate.concept_id
      WHERE candidate.passage_id = p.id AND original.passage_id = ?
    )
    ORDER BY p.chapter, p.verse`
  ).all(edition, id, id).map(toPassage);
}

function searchScripture(db, query, edition = 'traditional') {
  requireCurrentSchema(db);
  const input = query.normalize('NFC').trim();
  const citation = /^(?:BG\s*)?([1-9]\d*)\s*\.\s*([1-9]\d*)$/i.exec(input);
  if (citation) {
    const ref = `${citation[1]}.${citation[2]}`;
    return db.prepare(`${selectPassages} WHERE p.edition = ? AND p.ref = ?`).all(edition, ref).map(toPassage);
  }

  const words = input.match(/[\p{L}\p{M}\p{N}\p{Co}]+/gu);
  if (!words) return [];
  const match = words.map((word) => `"${word}"`).join(' AND ');
  return db.prepare(`${selectPassages}
    JOIN passage_fts ON passage_fts.passage_id = p.id
    WHERE passage_fts MATCH ? AND p.edition = ?
    ORDER BY bm25(passage_fts, 0.0, 1.0, 1.0, 3.0), p.chapter, p.verse`
  ).all(match, edition).map(toPassage);
}

module.exports = {
  migrateScriptureStore,
  replaceScriptureEdition,
  listScripturePassages,
  listScriptureConcepts,
  relatedScripturePassages,
  searchScripture,
};
