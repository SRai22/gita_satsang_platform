const { mkdirSync, readFileSync } = require('node:fs');
const { dirname, resolve } = require('node:path');
const Database = require('better-sqlite3');
const { validateFixturePackage } = require('./fixture-package.cjs');
const { migrateScriptureStore, replaceScriptureEdition, searchScripture } = require('../../packages/knowledge-engine/sqlite/store.cjs');

const defaultPackage = resolve(__dirname, '../../.build/fixtures/gita.package.json');
const defaultDatabase = resolve(__dirname, '../../.build/fixtures/gita.sqlite');

function importPackage(packagePath, databasePath) {
  const data = validateFixturePackage(JSON.parse(readFileSync(packagePath, 'utf8')));
  mkdirSync(dirname(databasePath), { recursive: true });
  const db = new Database(databasePath);
  try {
    const schemaVersion = migrateScriptureStore(db);
    const changed = replaceScriptureEdition(db, data);
    return `${changed ? 'Imported' : 'Already indexed'} ${data.manifest.passageCount} ${data.payload.edition} verses in ${databasePath} (schema ${schemaVersion})`;
  } finally {
    db.close();
  }
}

function main([mode, ...args]) {
  if (mode === 'import' && args.length <= 2) {
    const [packagePath = defaultPackage, databasePath = defaultDatabase] = args;
    return importPackage(resolve(packagePath), resolve(databasePath));
  }
  if (mode === 'search' && args.length >= 1 && args.length <= 3) {
    const [query, edition = 'traditional', databasePath = defaultDatabase] = args;
    const db = new Database(resolve(databasePath), { readonly: true });
    try {
      return JSON.stringify(searchScripture(db, query, edition), null, 2);
    } finally {
      db.close();
    }
  }
  throw new Error('Usage: sqlite-fixtures.cjs import [package-path] [database-path] or search <query> [edition] [database-path]');
}

if (require.main === module) {
  try {
    console.log(main(process.argv.slice(2)));
  } catch (error) {
    console.error(`Scripture SQLite error: ${error.message}`);
    process.exitCode = 1;
  }
}

module.exports = { main };
