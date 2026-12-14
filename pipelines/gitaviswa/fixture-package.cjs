const { createHash } = require('node:crypto');
const { isDeepStrictEqual } = require('node:util');
const { array, object, formatVersion, purpose, buildFixturePayload, createFixtureManifest } =
  require('../../packages/knowledge-engine/sqlite/fixture-payload.cjs');

function buildFixturePackage(input) {
  const payload = buildFixturePayload(input);
  const payloadSha256 = createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  return { manifest: createFixtureManifest(payload, payloadSha256), payload };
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
