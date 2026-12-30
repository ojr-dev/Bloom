import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { readJson, writeJson } from '../../lib/jsonFile';
import { addDays, dayKey } from './dates';

/** Mood from 1 (low) to 5 (great). */
export type Mood = 1 | 2 | 3 | 4 | 5;
export const MOODS: { value: Mood; label: string }[] = [
  { value: 1, label: 'Low' },
  { value: 2, label: 'Meh' },
  { value: 3, label: 'Okay' },
  { value: 4, label: 'Good' },
  { value: 5, label: 'Great' },
];

export type JournalEntry = {
  /** YYYY-MM-DD, local time. One entry per day. */
  date: string;
  mood: Mood | null;
  /** Up to three good things. */
  gratitude: string[];
  note: string;
  updatedAt: number;
};

export type EntryDraft = Pick<JournalEntry, 'mood' | 'gratitude' | 'note'>;

const FILE = 'journal.json';

/** An entry counts once it has a mood or at least one good thing. */
export const isFilled = (e: EntryDraft) => e.mood !== null || e.gratitude.some((g) => g.trim() !== '');

/** Days in a row with an entry, ending today (or yesterday, if today isn't written yet). */
export function streak(entries: Record<string, JournalEntry>, today: string = dayKey()): number {
  let day = entries[today] && isFilled(entries[today]) ? today : addDays(today, -1);
  let n = 0;
  while (entries[day] && isFilled(entries[day])) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

type Ctx = {
  entries: Record<string, JournalEntry>;
  /** Newest first. */
  list: JournalEntry[];
  loaded: boolean;
  save: (date: string, draft: EntryDraft) => Promise<void>;
  remove: (date: string) => Promise<void>;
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
      ref.current = obj;
      setEntries(obj);
      setLoaded(true);
    });
  }, []);

  const save = useCallback(
    async (date: string, draft: EntryDraft) => {
      const gratitude = draft.gratitude.map((g) => g.trim()).filter(Boolean).slice(0, 3);
      const clean = { mood: draft.mood, gratitude, note: draft.note.trim() };
      const next = { ...ref.current };
      // Saving an empty entry removes it, so it doesn't count toward a streak.
      if (isFilled(clean) || clean.note) next[date] = { date, ...clean, updatedAt: Date.now() };
      else delete next[date];
      await commit(next);
    },
    [commit],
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
  const value = useMemo(() => ({ entries, list, loaded, save, remove }), [entries, list, loaded, save, remove]);
  return <JournalContext.Provider value={value}>{children}</JournalContext.Provider>;
}

export function useJournal() {
  const ctx = useContext(JournalContext);
  if (!ctx) throw new Error('useJournal must be used inside JournalProvider');
  return ctx;
}
