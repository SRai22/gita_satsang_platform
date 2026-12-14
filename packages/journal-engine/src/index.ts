export type JournalEntry = {
  id: string;
  text: string;
  updatedAt: string;
};

export type JournalStorage = {
  read(): Promise<string | null>;
  write(document: string): Promise<void>;
};

function isEntry(value: unknown): value is JournalEntry {
  if (typeof value !== 'object' || value === null) return false;
  const entry = value as Partial<JournalEntry>;
  return typeof entry.id === 'string' && entry.id.length > 0
    && typeof entry.text === 'string' && entry.text.trim().length > 0
    && typeof entry.updatedAt === 'string' && Number.isFinite(Date.parse(entry.updatedAt));
}

export async function readJournal(storage: JournalStorage): Promise<JournalEntry[]> {
  const raw = await storage.read();
  if (raw === null) return [];

  let document: { version?: unknown; entries?: unknown } | null;
  try {
    document = JSON.parse(raw);
  } catch {
    throw new Error('The journal data could not be read');
  }
  const entries = document?.entries;
  if (document?.version !== 1 || !Array.isArray(entries) || !entries.every(isEntry)) {
    throw new Error('The journal data is invalid');
  }
  if (new Set(entries.map((entry) => entry.id)).size !== entries.length) {
    throw new Error('The journal data contains duplicate entries');
  }
  return entries;
}

export async function saveJournalEntry(storage: JournalStorage, entries: readonly JournalEntry[], entry: JournalEntry) {
  if (!isEntry(entry)) throw new Error('The journal entry is invalid');
  const updated = [entry, ...entries.filter((saved) => saved.id !== entry.id)];
  await storage.write(JSON.stringify({ version: 1, entries: updated }));
  return updated;
}

export async function deleteJournalEntry(storage: JournalStorage, entries: readonly JournalEntry[], id: string) {
  const updated = entries.filter((entry) => entry.id !== id);
  await storage.write(JSON.stringify({ version: 1, entries: updated }));
  return updated;
}
