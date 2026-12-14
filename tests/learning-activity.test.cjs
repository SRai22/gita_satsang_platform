const assert = require('node:assert/strict');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const test = require('node:test');
const Database = require('better-sqlite3');
const {
  clearReadingHistory, exportLearningActivity, readLearningActivity, recordPassage, toggleBookmark,
} = require('../.build/learning-engine/src');

const action = 'gita:traditional:2.47';
const equanimity = 'gita:traditional:2.48';
const practice = 'gita:traditional:6.35';

function temporaryStoragePath(t) {
  const directory = mkdtempSync(join(tmpdir(), 'satsang-learning-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  return join(directory, 'storage.sqlite');
}

function openStorage(path, { readonly = false } = {}) {
  const db = new Database(path, { readonly });
  if (!readonly) db.exec('CREATE TABLE IF NOT EXISTS storage (key TEXT PRIMARY KEY NOT NULL, value TEXT)');
  return {
    close: () => db.close(),
    getItemSync: (key) => db.prepare('SELECT value FROM storage WHERE key = ?').get(key)?.value ?? null,
    setItemSync: (key, value) => db.prepare('INSERT OR REPLACE INTO storage (key, value) VALUES (?, ?)').run(key, value),
    removeItemSync: (key) => db.prepare('DELETE FROM storage WHERE key = ?').run(key).changes > 0,
  };
}

test('exports older bookmark and history records in order without exporting other stored data', (t) => {
  const storage = openStorage(':memory:');
  t.after(() => storage.close());
  storage.setItemSync('bookmarks', JSON.stringify([action, practice]));
  storage.setItemSync('history', JSON.stringify([equanimity, action]));
  storage.setItemSync('zoom', 'https://zoom.us/j/123?pwd=fixture');
  storage.setItemSync('youtube', 'https://www.youtube.com/watch?v=fixture');
  storage.setItemSync('journal', 'private fixture');

  assert.deepEqual(JSON.parse(exportLearningActivity(storage)), {
    format: 'satsang-learning-activity',
    version: 1,
    bookmarks: [action, practice],
    readingHistory: [equanimity, action],
  });
  assert.deepEqual(recordPassage(storage, action), [action, equanimity]);
  assert.deepEqual(toggleBookmark(storage, action), [practice]);
  assert.deepEqual(toggleBookmark(storage, equanimity), [practice, equanimity]);
  assert.deepEqual(readLearningActivity(storage), {
    bookmarks: [practice, equanimity],
    readingHistory: [action, equanimity],
  });
});

test('clears history across database reopen and preserves bookmarks and media', (t) => {
  const path = temporaryStoragePath(t);
  const original = openStorage(path);
  try {
    toggleBookmark(original, action);
    original.setItemSync('zoom', 'https://zoom.us/j/123?pwd=fixture');
    recordPassage(original, practice);
    clearReadingHistory(original);
    clearReadingHistory(original);
  } finally {
    original.close();
  }

  const reopened = openStorage(path);
  try {
    assert.deepEqual(readLearningActivity(reopened), { bookmarks: [action], readingHistory: [] });
    assert.equal(reopened.getItemSync('zoom'), 'https://zoom.us/j/123?pwd=fixture');
    assert.deepEqual(recordPassage(reopened, equanimity), [equanimity]);
  } finally {
    reopened.close();
  }
});

test('retains the existing history if SQLite rejects its deletion', (t) => {
  const path = temporaryStoragePath(t);
  const storage = openStorage(path);
  try {
    recordPassage(storage, practice);
  } finally {
    storage.close();
  }

  const readonly = openStorage(path, { readonly: true });
  try {
    assert.throws(() => clearReadingHistory(readonly), { code: 'SQLITE_READONLY' });
    assert.deepEqual(readLearningActivity(readonly).readingHistory, [practice]);
  } finally {
    readonly.close();
  }
});
