import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { readJson, writeJson } from '../../lib/jsonFile';
import { dayKey } from './dates';
import { levelId } from './EmotionsProvider';

/** One mood logged during a day. A day can have as many as the person likes. */
export type CheckIn = {
  id: string;
  emotionId: string;
  /** When it was logged. Null when filled in on a later day, since the time isn't known. */
  at: number | null;
};

export type JournalEntry = {
  /** YYYY-MM-DD, local time. One entry per day. */
  date: string;
  /** In the order they were logged. */
  checkIns: CheckIn[];
  /** Up to three good things. */
  gratitude: string[];
  note: string;
  updatedAt: number;
};

export type EntryDraft = Pick<JournalEntry, 'gratitude' | 'note'>;

const FILE = 'journal.json';

const isEmpty = (e: Omit<JournalEntry, 'date' | 'updatedAt'>) => !e.checkIns.length && !e.gratitude.length && !e.note;

/** Entries from the first version had one mood from 1 to 5. Turn it into a check-in with no time. */
function upgrade(raw: JournalEntry & { mood?: number | null }): JournalEntry {
  const { mood, ...e } = raw;
  if (Array.isArray(e.checkIns)) return e;
  return { ...e, checkIns: mood ? [{ id: `first-${e.date}`, emotionId: levelId(mood), at: null }] : [] };
}

let counter = 0;
const newId = () => `${Date.now().toString(36)}-${(counter++).toString(36)}`;

type Ctx = {
  entries: Record<string, JournalEntry>;
  /** Newest first. */
  list: JournalEntry[];
  loaded: boolean;
  save: (date: string, draft: EntryDraft) => Promise<void>;
  remove: (date: string) => Promise<void>;
  addCheckIn: (date: string, emotionId: string) => Promise<void>;
  removeCheckIn: (date: string, id: string) => Promise<void>;
};

const JournalContext = createContext<Ctx | null>(null);

export function JournalProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<Record<string, JournalEntry>>({});
  const [loaded, setLoaded] = useState(false);
  const ref = useRef<Record<string, JournalEntry>>({});

  const commit = useCallback(async (next: Record<string, JournalEntry>) => {
    ref.current = next;
    setEntries(next);
    await writeJson(FILE, next);
  }, []);

  useEffect(() => {
    readJson<unknown>(FILE, {}).then((data) => {
      const obj = data && typeof data === 'object' && !Array.isArray(data) ? (data as Record<string, JournalEntry>) : {};
      const next = Object.fromEntries(Object.entries(obj).map(([k, e]) => [k, upgrade(e)]));
      ref.current = next;
      setEntries(next);
      setLoaded(true);
    });
  }, []);

  // Changes one day. A day left with nothing in it is removed.
  const patch = useCallback(
    async (date: string, change: (e: JournalEntry) => Partial<JournalEntry>) => {
      const old = ref.current[date] ?? { date, checkIns: [], gratitude: [], note: '', updatedAt: 0 };
      const day = { ...old, ...change(old), updatedAt: Date.now() };
      const next = { ...ref.current };
      if (isEmpty(day)) delete next[date];
      else next[date] = day;
      await commit(next);
    },
    [commit],
  );

  const save = useCallback(
    (date: string, draft: EntryDraft) =>
      patch(date, () => ({
        gratitude: draft.gratitude.map((g) => g.trim()).filter(Boolean).slice(0, 3),
        note: draft.note.trim(),
      })),
    [patch],
  );

  const addCheckIn = useCallback(
    (date: string, emotionId: string) =>
      patch(date, (e) => ({
        checkIns: [...e.checkIns, { id: newId(), emotionId, at: date === dayKey() ? Date.now() : null }],
      })),
    [patch],
  );

  const removeCheckIn = useCallback(
    (date: string, id: string) => patch(date, (e) => ({ checkIns: e.checkIns.filter((c) => c.id !== id) })),
    [patch],
  );

  const remove = useCallback(
    async (date: string) => {
      const next = { ...ref.current };
      delete next[date];
      await commit(next);
    },
    [commit],
  );

  const list = useMemo(() => Object.values(entries).sort((a, b) => (a.date < b.date ? 1 : -1)), [entries]);
  const value = useMemo(
    () => ({ entries, list, loaded, save, remove, addCheckIn, removeCheckIn }),
    [entries, list, loaded, save, remove, addCheckIn, removeCheckIn],
  );
  return <JournalContext.Provider value={value}>{children}</JournalContext.Provider>;
}

export function useJournal() {
  const ctx = useContext(JournalContext);
  if (!ctx) throw new Error('useJournal must be used inside JournalProvider');
  return ctx;
}
