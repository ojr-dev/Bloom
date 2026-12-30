import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { readJson, writeJson } from '../../lib/jsonFile';
import { colors, emotionPalette, moodColors } from '../../theme';

/** 1 (low) to 5 (great). Sets how tall the emotion's bar is on the graph. */
export type Level = 1 | 2 | 3 | 4 | 5;
export const LEVELS: { value: Level; text: string }[] = [
  { value: 1, text: 'Low' },
  { value: 2, text: 'Meh' },
  { value: 3, text: 'Okay' },
  { value: 4, text: 'Good' },
  { value: 5, text: 'Great' },
];

export type Emotion = {
  id: string;
  label: string;
  color: string;
  level: Level;
  /** Deleted emotions are hidden from the picker but kept, so past days keep their colors. */
  deleted?: boolean;
};
export type EmotionDraft = Pick<Emotion, 'label' | 'color' | 'level'>;

export const DEFAULT_EMOTIONS: Emotion[] = [
  { id: 'happy', label: 'Happy', color: emotionPalette[0], level: 5 },
  { id: 'loved', label: 'Loved', color: emotionPalette[4], level: 5 },
  { id: 'calm', label: 'Calm', color: emotionPalette[9], level: 4 },
  { id: 'okay', label: 'Okay', color: emotionPalette[8], level: 3 },
  { id: 'tired', label: 'Tired', color: emotionPalette[12], level: 2 },
  { id: 'anxious', label: 'Anxious', color: emotionPalette[5], level: 2 },
  { id: 'sad', label: 'Sad', color: emotionPalette[7], level: 1 },
  { id: 'angry', label: 'Angry', color: emotionPalette[2], level: 1 },
];

export const levelId = (level: number) => `level-${level}`;
// The first version's Low to Great scale. Only old entries point at these.
const OLD_SCALE: Emotion[] = LEVELS.map((l) => ({
  id: levelId(l.value),
  label: l.text,
  color: moodColors[l.value - 1],
  level: l.value,
}));
const UNKNOWN: Emotion = { id: '', label: 'Mood', color: colors.muted, level: 3 };

const FILE = 'emotions.json';

type Ctx = {
  /** The ones to choose from. */
  emotions: Emotion[];
  /** Looks up any emotion a past check-in may use, including deleted ones. */
  find: (id: string) => Emotion;
  /** Adds an emotion, or changes the one with this id. */
  save: (draft: EmotionDraft, id?: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
};

const EmotionsContext = createContext<Ctx | null>(null);

export function EmotionsProvider({ children }: { children: ReactNode }) {
  const [all, setAll] = useState<Emotion[]>(DEFAULT_EMOTIONS);
  const ref = useRef(all);

  const commit = useCallback(async (next: Emotion[]) => {
    ref.current = next;
    setAll(next);
    await writeJson(FILE, next);
  }, []);

  useEffect(() => {
    readJson<unknown>(FILE, null).then((data) => {
      if (!Array.isArray(data) || !data.length) return;
      ref.current = data as Emotion[];
      setAll(ref.current);
    });
  }, []);

  const save = useCallback(
    (draft: EmotionDraft, id?: string) => {
      const clean = { ...draft, label: draft.label.trim() };
      return commit(
        id
          ? ref.current.map((e) => (e.id === id ? { ...e, ...clean } : e))
          : [...ref.current, { id: `e-${Date.now().toString(36)}-${ref.current.length}`, ...clean }],
      );
    },
    [commit],
  );

  const remove = useCallback(
    (id: string) => commit(ref.current.map((e) => (e.id === id ? { ...e, deleted: true } : e))),
    [commit],
  );

  const value = useMemo(() => {
    const byId = new Map([...OLD_SCALE, ...all].map((e) => [e.id, e]));
    return { emotions: all.filter((e) => !e.deleted), find: (id: string) => byId.get(id) ?? UNKNOWN, save, remove };
  }, [all, save, remove]);
  return <EmotionsContext.Provider value={value}>{children}</EmotionsContext.Provider>;
}

export function useEmotions() {
  const ctx = useContext(EmotionsContext);
  if (!ctx) throw new Error('useEmotions must be used inside EmotionsProvider');
  return ctx;
}
