import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { readJson, writeJson } from '../../lib/jsonFile';
import { useAffirmations } from '../affirmations/AffirmationsProvider';

export type Playlist = {
  id: string;
  name: string;
  /** Affirmation ids, in play order. */
  itemIds: string[];
  createdAt: number;
};

const FILE = 'playlists.json';

type Ctx = {
  playlists: Playlist[];
  loaded: boolean;
  create: (name: string) => Promise<Playlist>;
  rename: (id: string, name: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  removeMany: (ids: string[]) => Promise<void>;
  addItems: (id: string, itemIds: string[]) => Promise<void>;
  removeItem: (id: string, itemId: string) => Promise<void>;
  move: (id: string, index: number, dir: -1 | 1) => Promise<void>;
};

const PlaylistsContext = createContext<Ctx | null>(null);
const newId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export function PlaylistsProvider({ children }: { children: ReactNode }) {
  const { items, loaded: affLoaded } = useAffirmations();
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [loaded, setLoaded] = useState(false);
  const ref = useRef<Playlist[]>([]);

  const commit = useCallback(async (next: Playlist[]) => {
    ref.current = next;
    setPlaylists(next);
    await writeJson(FILE, next);
  }, []);

  useEffect(() => {
    readJson<unknown>(FILE, []).then((data) => {
      const list = Array.isArray(data) ? (data as Playlist[]) : [];
      ref.current = list;
      setPlaylists(list);
      setLoaded(true);
    });
  }, []);

  // When a recording is deleted, take it out of every playlist too.
  useEffect(() => {
    if (!loaded || !affLoaded) return;
    const known = new Set(items.map((a) => a.id));
    let changed = false;
    const next = ref.current.map((p) => {
      const kept = p.itemIds.filter((i) => known.has(i));
      if (kept.length !== p.itemIds.length) changed = true;
      return kept.length === p.itemIds.length ? p : { ...p, itemIds: kept };
    });
    if (changed) commit(next);
  }, [items, loaded, affLoaded, commit]);

  const update = useCallback(
    (id: string, fn: (p: Playlist) => Playlist) => commit(ref.current.map((p) => (p.id === id ? fn(p) : p))),
    [commit],
  );

  const create = useCallback(
    async (name: string) => {
      const p: Playlist = { id: newId(), name: name.trim() || 'New playlist', itemIds: [], createdAt: Date.now() };
      await commit([...ref.current, p]);
      return p;
    },
    [commit],
  );

  const rename = useCallback(
    async (id: string, name: string) => {
      const clean = name.trim();
      if (clean) await update(id, (p) => ({ ...p, name: clean }));
    },
    [update],
  );

  const remove = useCallback(async (id: string) => commit(ref.current.filter((p) => p.id !== id)), [commit]);
  const removeMany = useCallback(
    async (ids: string[]) => commit(ref.current.filter((p) => !ids.includes(p.id))),
    [commit],
  );

  const addItems = useCallback(
    async (id: string, itemIds: string[]) =>
      update(id, (p) => ({ ...p, itemIds: [...p.itemIds, ...itemIds.filter((i) => !p.itemIds.includes(i))] })),
    [update],
  );

  const removeItem = useCallback(
    async (id: string, itemId: string) => update(id, (p) => ({ ...p, itemIds: p.itemIds.filter((i) => i !== itemId) })),
    [update],
  );

  const move = useCallback(
    async (id: string, index: number, dir: -1 | 1) =>
      update(id, (p) => {
        const to = index + dir;
        if (to < 0 || to >= p.itemIds.length) return p;
        const ids = [...p.itemIds];
        [ids[index], ids[to]] = [ids[to], ids[index]];
        return { ...p, itemIds: ids };
      }),
    [update],
  );

  const value = useMemo(
    () => ({ playlists, loaded, create, rename, remove, removeMany, addItems, removeItem, move }),
    [playlists, loaded, create, rename, remove, removeMany, addItems, removeItem, move],
  );
  return <PlaylistsContext.Provider value={value}>{children}</PlaylistsContext.Provider>;
}

export function usePlaylists() {
  const ctx = useContext(PlaylistsContext);
  if (!ctx) throw new Error('usePlaylists must be used inside PlaylistsProvider');
  return ctx;
}
