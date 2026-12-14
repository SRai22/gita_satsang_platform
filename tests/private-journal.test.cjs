const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { readJournal, saveJournalEntry, deleteJournalEntry } = require('../.build/journal-engine/src');
const { exportLearningActivity } = require('../.build/learning-engine/src');
const { evidencePacket } = require('../.build/knowledge-engine/src');

const first = { id: 'first', text: '  अभ्यास\nPrivate test text.', updatedAt: '2026-12-13T11:00:00.000Z' };
const second = { id: 'second', text: 'Second private entry.', updatedAt: '2026-12-13T11:05:00.000Z' };

function inMemoryVault(initial = null) {
  let document = initial;
  return {
    async read() { return document; },
    async write(updated) { document = updated; },
  };
}

test('creates, edits, reopens, and deletes a private journal entry by ID', async () => {
  const vault = inMemoryVault();
  assert.deepEqual(await readJournal(vault), []);

  let entries = await saveJournalEntry(vault, [], first);
  entries = await saveJournalEntry(vault, entries, second);
  assert.deepEqual(await readJournal(vault), [second, first]);

  const edited = { ...first, text: 'An edited entry.', updatedAt: '2026-12-13T11:08:00.000Z' };
  entries = await saveJournalEntry(vault, entries, edited);
  assert.deepEqual(await readJournal(vault), [edited, second]);

  await deleteJournalEntry(vault, entries, edited.id);
  assert.deepEqual(await readJournal(vault), [second]);
});

test('rejects unreadable journals and preserves the last saved entry after a write failure', async () => {
  await assert.rejects(readJournal(inMemoryVault('unreadable document')), /could not be read/);
  await assert.rejects(readJournal(inMemoryVault('{"version":2,"entries":[]}')), /invalid/);
  await assert.rejects(readJournal(inMemoryVault(JSON.stringify({ version: 1, entries: [first, first] }))), /duplicate/);

  const vault = inMemoryVault();
  const existing = await saveJournalEntry(vault, [], first);
  const failing = { ...vault, async write() { throw new Error('Storage failed'); } };
  await assert.rejects(saveJournalEntry(failing, existing, second), /Storage failed/);
  await assert.rejects(deleteJournalEntry(failing, existing, first.id), /Storage failed/);
  await assert.rejects(saveJournalEntry(vault, existing, { ...second, text: '  ' }), /invalid/);
  assert.deepEqual(await readJournal(vault), [first]);
});

test('keeps journal content outside learning exports and scripture evidence', async () => {
  const vault = inMemoryVault();
  await saveJournalEntry(vault, [], first);
  const passageId = 'gita:traditional:2.47';
  const learning = { getItemSync: (key) => key === 'history' ? JSON.stringify([passageId]) : null };
  const exported = JSON.parse(exportLearningActivity(learning));
  assert.deepEqual(exported, {
    format: 'satsang-learning-activity', version: 1, bookmarks: [], readingHistory: [passageId],
  });

  const evidence = evidencePacket('BG 2.47', {
    exploredPassageIds: [passageId], preferredLanguage: 'en', exploredConceptIds: [],
  });
  assert.ok(evidence.evidence.some((passage) => passage.id === passageId));
  assert.doesNotMatch(JSON.stringify(evidence), /Private test text/);

  for (const directory of ['packages/knowledge-engine/src', 'packages/learning-engine/src']) {
    for (const file of readdirSync(directory).filter((name) => name.endsWith('.ts'))) {
      assert.doesNotMatch(readFileSync(join(directory, file), 'utf8'), /journal-engine|PrivateJournal|SatsangPrivateJournal/i);
    }
  }
});
