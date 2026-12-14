const { createHash } = require('node:crypto');
const { isDeepStrictEqual } = require('node:util');

const formatVersion = 1;
const purpose = 'prototype-fixture';
const traditionalChapterLengths = [47, 72, 43, 42, 29, 47, 30, 28, 34, 42, 55, 20, 34, 27, 20, 24, 28, 78];

function object(value, label) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${label} must be an object`);
  }
  return value;
}

function array(value, label) {
  if (!Array.isArray(value)) throw new Error(`${label} must be an array`);
  return value;
}

function text(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${label} must be non-empty text`);
  return value;
}

function normalizeProvenance(value, evidenceKind, label) {
  const entry = object(value, label);
  if (entry.evidenceKind !== evidenceKind) throw new Error(`${label} must describe ${evidenceKind}`);
  if (!['cleared', 'pending', 'restricted'].includes(entry.rights)) {
    throw new Error(`${label} must have a known rights status`);
  }
  return {
    source: text(entry.source, `${label}.source`),
    version: text(entry.version, `${label}.version`),
    evidenceKind,
    rights: entry.rights,
  };
}

function normalizeConcepts(entries) {
  const byId = new Map();
  for (const entry of array(entries, 'concepts')) {
    const { id, label, aliases } = object(entry, 'concept');
    if (typeof id !== 'string' || !/^concept:[a-z0-9-]+$/.test(id)) {
      throw new Error('A concept requires a valid concept ID');
    }
    if (byId.has(id)) throw new Error(`Duplicate concept ID ${id}`);
    byId.set(id, {
      id,
      label: text(label, `${id}.label`),
      aliases: array(aliases, `${id}.aliases`).map((alias) => text(alias, `${id}.alias`)).sort(),
    });
  }
  return byId;
}

function normalizePassage(entry, edition, concepts) {
  const row = object(entry, 'verse');
  const { id: sourceId, chapter, verse, ref } = row;
  if (!Number.isInteger(chapter) || chapter < 1 || chapter > traditionalChapterLengths.length) {
    throw new Error('A verse requires a chapter from 1 to 18');
  }
  // In the pinned 701-verse numbering, only chapter 13 includes the opening question.
  const hasOpeningVariant = edition === 'gitaviswa-701' && chapter === 13;
  const lastVerse = traditionalChapterLengths[chapter - 1] + Number(hasOpeningVariant);
  if (!Number.isInteger(verse) || verse < 1 || verse > lastVerse) {
    throw new Error(`Verse number is out of range for ${edition} chapter ${chapter}`);
  }

  const id = `gita:${edition}:${chapter}.${verse}`;
  const expectedSourceId = edition === 'traditional' ? id : `BG_${chapter}.${verse}`;
  if (ref !== `${chapter}.${verse}` || sourceId !== expectedSourceId) {
    throw new Error(`Source ID and reference disagree with verse coordinates for ${id}`);
  }
  const traditionalVerse = verse - Number(hasOpeningVariant);
  const canonical = traditionalVerse > 0;
  if (row.canonical !== canonical) throw new Error(`Unexpected canonical flag for ${sourceId}`);

  const sanskrit = array(row.sanskrit, `${sourceId}.sanskrit`)
    .map((line) => text(line, `${sourceId}.sanskrit line`)).join('\n');
  const conceptIds = new Set();
  for (const conceptId of array(row.conceptIds, `${sourceId}.conceptIds`)) {
    if (!concepts.has(conceptId)) throw new Error(`Unknown concept ${conceptId} on ${sourceId}`);
    if (conceptIds.has(conceptId)) throw new Error(`Duplicate concept link ${conceptId} on ${sourceId}`);
    conceptIds.add(conceptId);
  }

  return {
    id,
    sourceId,
    ref,
    chapter,
    verse,
    canonical,
    traditionalId: canonical ? `gita:traditional:${chapter}.${traditionalVerse}` : null,
    citation: `BG ${ref}`,
    sanskrit: text(sanskrit, `${sourceId}.sanskrit`),
    gloss: text(row.gloss, `${sourceId}.gloss`),
    conceptIds: [...conceptIds].sort(),
    provenance: normalizeProvenance(row.provenance, 'scripture', `${sourceId}.provenance`),
    glossProvenance: normalizeProvenance(row.glossProvenance, 'editorial_gloss', `${sourceId}.glossProvenance`),
  };
}

function buildFixturePackage(input) {
  const { edition, concepts, verses } = object(input, 'fixture input');
  if (edition !== 'traditional' && edition !== 'gitaviswa-701') throw new Error(`Unknown fixture edition ${edition}`);

  const conceptsById = normalizeConcepts(concepts);
  const passages = array(verses, 'verses').map((verse) => normalizePassage(verse, edition, conceptsById));
  if (!passages.length) throw new Error('A fixture package requires at least one verse');
  const ids = new Set();
  for (const passage of passages) {
    if (ids.has(passage.id)) throw new Error(`Duplicate verse reference ${passage.id}`);
    ids.add(passage.id);
  }
  passages.sort((a, b) => a.chapter - b.chapter || a.verse - b.verse);
  const payload = {
    edition,
    concepts: [...conceptsById.keys()].sort().map((id) => conceptsById.get(id)),
    passages,
  };
  return {
    manifest: {
      formatVersion,
      purpose,
      passageCount: payload.passages.length,
      conceptCount: payload.concepts.length,
      payloadSha256: createHash('sha256').update(JSON.stringify(payload)).digest('hex'),
    },
    payload,
  };
}

function validateFixturePackage(value) {
  const { manifest, payload } = object(value, 'fixture package');
  const header = object(manifest, 'manifest');
  if (header.formatVersion !== formatVersion || header.purpose !== purpose) {
    throw new Error('Unsupported fixture package format or purpose');
  }
  const { edition, concepts, passages } = object(payload, 'payload');
  const expected = buildFixturePackage({
    edition,
    concepts,
    verses: array(passages, 'passages').map((passage) => {
      const row = object(passage, 'passage');
      return { ...row, id: row.sourceId, sanskrit: [row.sanskrit] };
    }),
  });
  if (header.payloadSha256 !== expected.manifest.payloadSha256) throw new Error('Fixture package SHA-256 mismatch');
  if (!isDeepStrictEqual(value, expected)) throw new Error('Fixture package does not match its normalized records');
  return expected;
}

module.exports = { buildFixturePackage, validateFixturePackage };
