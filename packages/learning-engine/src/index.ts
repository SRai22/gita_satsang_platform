type ActivityStorage = {
  getItemSync(key: string): string | null;
  setItemSync(key: string, value: string): void;
  removeItemSync(key: string): boolean;
};

const bookmarksKey = 'bookmarks';
const historyKey = 'history';

function readIds(storage: ActivityStorage, key: string): string[] {
  const raw = storage.getItemSync(key);
  try {
    const value: unknown = JSON.parse(raw ?? '[]');
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function readLearningActivity(storage: ActivityStorage) {
  return {
    bookmarks: readIds(storage, bookmarksKey),
    readingHistory: readIds(storage, historyKey),
  };
}

export function recordPassage(storage: ActivityStorage, passageId: string) {
  const history = [passageId, ...readIds(storage, historyKey).filter((id) => id !== passageId)];
  storage.setItemSync(historyKey, JSON.stringify(history));
  return history;
}

export function toggleBookmark(storage: ActivityStorage, passageId: string) {
  const bookmarks = readIds(storage, bookmarksKey);
  const updated = bookmarks.includes(passageId)
    ? bookmarks.filter((id) => id !== passageId)
    : [...bookmarks, passageId];
  storage.setItemSync(bookmarksKey, JSON.stringify(updated));
  return updated;
}

export function clearReadingHistory(storage: ActivityStorage) {
  storage.removeItemSync(historyKey);
}

export function exportLearningActivity(storage: ActivityStorage) {
  return `${JSON.stringify({
    format: 'satsang-learning-activity',
    version: 1,
    ...readLearningActivity(storage),
  }, null, 2)}\n`;
}

export function passageForLocalDay<T>(passages: readonly T[], date: Date): T | undefined {
  // Project local wall time onto UTC so the index follows dates across daylight-saving changes.
  const localTime = date.getTime() - date.getTimezoneOffset() * 60_000;
  const day = Math.floor(localTime / 86_400_000);
  if (!passages.length || !Number.isFinite(day)) return undefined;
  const index = ((day % passages.length) + passages.length) % passages.length;
  return passages[index];
}
