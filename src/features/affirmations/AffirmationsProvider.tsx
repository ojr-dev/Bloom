import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { deleteRecording, keepRecording, loadAffirmations, saveAffirmations } from './storage';
import type { Affirmation } from './types';

type Ctx = {
  items: Affirmation[];
  loaded: boolean;
  add: (tempUri: string, durationMs: number) => Promise<Affirmation>;
  rename: (id: string, title: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  removeMany: (ids: string[]) => Promise<void>;
};

const AffirmationsContext = createContext<Ctx | null>(null);

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export function AffirmationsProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Affirmation[]>([]);
  const [loaded, setLoaded] = useState(false);
  const ref = useRef<Affirmation[]>([]);

  const commit = useCallback(async (next: Affirmation[]) => {
    ref.current = next;
    setItems(next);
    await saveAffirmations(next);
  }, []);

  useEffect(() => {
    loadAffirmations().then((list) => {
      ref.current = list;
      setItems(list);
      setLoaded(true);
    });
  }, []);

  const add = useCallback(
    async (tempUri: string, durationMs: number) => {
      const id = newId();
      const fileName = await keepRecording(tempUri, id);
      const item: Affirmation = {
        id,
        fileName,
        durationMs,
        title: `Affirmation ${ref.current.length + 1}`,
        createdAt: Date.now(),
      };
      await commit([item, ...ref.current]);
      return item;
    },
    [commit],
  );

  const rename = useCallback(
    async (id: string, title: string) => {
      const clean = title.trim();
      if (!clean) return;
      await commit(ref.current.map((a) => (a.id === id ? { ...a, title: clean } : a)));
    },
    [commit],
  );

  const remove = useCallback(
    async (id: string) => {
      const item = ref.current.find((a) => a.id === id);
      if (item) deleteRecording(item.fileName);
      await commit(ref.current.filter((a) => a.id !== id));
    },
    [commit],
  );

  const removeMany = useCallback(
    async (ids: string[]) => {
      const gone = new Set(ids);
      ref.current.filter((a) => gone.has(a.id)).forEach((a) => deleteRecording(a.fileName));
      await commit(ref.current.filter((a) => !gone.has(a.id)));
    },
    [commit],
  );

  const value = useMemo(
    () => ({ items, loaded, add, rename, remove, removeMany }),
    [items, loaded, add, rename, remove, removeMany],
  );
  return <AffirmationsContext.Provider value={value}>{children}</AffirmationsContext.Provider>;
}

export function useAffirmations() {
  const ctx = useContext(AffirmationsContext);
  if (!ctx) throw new Error('useAffirmations must be used inside AffirmationsProvider');
  return ctx;
}
