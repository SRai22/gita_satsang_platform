import { CryptoDigestAlgorithm, digestStringAsync } from 'expo-crypto';
import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';
import { concepts, passages } from '../../packages/knowledge-engine/src';
import { buildStudyEvidence } from '../../packages/knowledge-engine/src/study-evidence';
import { buildFixturePayload, createFixtureManifest, prototypeFixtureInput } from '../../packages/knowledge-engine/sqlite/fixture-payload.cjs';
import {
  listScriptureConcepts,
  listScripturePassages,
  migrateScriptureStore,
  relatedScripturePassages,
  replaceScriptureEdition,
  searchScripture,
  type ScriptureConnection,
  type SqlValue,
} from '../../packages/knowledge-engine/sqlite/store.cjs';

function scriptureConnection(db: SQLiteDatabase): ScriptureConnection {
  return {
    exec: (sql) => db.execSync(sql),
    prepare: (sql) => ({
      get: (...params: SqlValue[]) => db.getFirstSync(sql, params),
      all: (...params: SqlValue[]) => db.getAllSync(sql, params),
      run: (...params: SqlValue[]) => db.runSync(sql, params),
    }),
  };
}

export async function openScriptureReader() {
  const payload = buildFixturePayload(prototypeFixtureInput({ concepts, passages }));
  const sha256 = await digestStringAsync(CryptoDigestAlgorithm.SHA256, JSON.stringify(payload));
  const manifest = createFixtureManifest(payload, sha256);
  const database = openDatabaseSync('satsang-scripture.sqlite');
  const db = scriptureConnection(database);
  try {
    migrateScriptureStore(db);
    replaceScriptureEdition(db, { manifest, payload });
    const catalog = listScripturePassages(db);
    if (!catalog.length) throw new Error('The scripture database has no sample passages');
    const related = (id: string) => relatedScripturePassages(db, id);
    return {
      passages: catalog,
      concepts: listScriptureConcepts(db),
      studyEvidence: (query: string) => buildStudyEvidence(searchScripture(db, query), related),
      related,
      close: () => database.closeSync(),
    };
  } catch (error) {
    database.closeSync();
    throw error;
  }
}

export type ScriptureReader = Awaited<ReturnType<typeof openScriptureReader>>;
