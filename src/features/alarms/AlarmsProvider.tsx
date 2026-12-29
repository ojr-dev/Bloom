import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { BloomAlarm, NativeAlarm } from '../../../modules/bloom-alarm';
import { readJson, writeJson } from '../../lib/jsonFile';
import { useAffirmations } from '../affirmations/AffirmationsProvider';
import { audioUri } from '../affirmations/storage';
import { usePlaylists } from '../playlists/PlaylistsProvider';

export type Alarm = {
  id: string;
  hour: number;
  minute: number;
  /** Bit 0 = Sunday … bit 6 = Saturday. 0 = rings once. */
  days: number;
  playlistId: string | null;
  enabled: boolean;
  snoozeMinutes: number;
  createdAt: number;
};

export type AlarmDraft = Omit<Alarm, 'id' | 'createdAt'>;

const FILE = 'alarms.json';
export const SNOOZE_OPTIONS = [5, 9, 10, 15];
export const TEST_SECONDS = 10;

type Ctx = {
  alarms: Alarm[];
  loaded: boolean;
  /** False in Expo Go or the browser: alarms are saved but can't ring. */
  canRing: boolean;
  save: (draft: AlarmDraft, id?: string) => Promise<Alarm>;
  setEnabled: (id: string, enabled: boolean) => Promise<void>;
  remove: (id: string) => Promise<void>;
  removeMany: (ids: string[]) => Promise<void>;
  test: (draft: AlarmDraft) => boolean;
};

const AlarmsContext = createContext<Ctx | null>(null);
const newId = () => `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export function AlarmsProvider({ children }: { children: ReactNode }) {
  const { items, loaded: affLoaded } = useAffirmations();
  const { playlists, loaded: plLoaded } = usePlaylists();
  const [alarms, setAlarms] = useState<Alarm[]>([]);
  const [loaded, setLoaded] = useState(false);
  const ref = useRef<Alarm[]>([]);

  const commit = useCallback(async (next: Alarm[]) => {
    ref.current = next;
    setAlarms(next);
    await writeJson(FILE, next);
  }, []);

  // One-time alarms switch themselves off after ringing, even while Bloom is closed.
  const pickUpAutoDisabled = useCallback(async () => {
    const ids = BloomAlarm?.consumeAutoDisabled() ?? [];
    if (!ids.length) return;
    const off = new Set(ids);
    if (ref.current.some((a) => off.has(a.id) && a.enabled)) {
      await commit(ref.current.map((a) => (off.has(a.id) ? { ...a, enabled: false } : a)));
    }
  }, [commit]);

  useEffect(() => {
    readJson<unknown>(FILE, []).then(async (data) => {
      const list = Array.isArray(data) ? (data as Alarm[]) : [];
      ref.current = list;
      setAlarms(list);
      await pickUpAutoDisabled();
      setLoaded(true);
    });
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') pickUpAutoDisabled();
    });
    return () => sub.remove();
  }, [pickUpAutoDisabled]);

  const toNative = useCallback(
    (a: Pick<Alarm, 'id' | 'hour' | 'minute' | 'days' | 'enabled' | 'playlistId' | 'snoozeMinutes'>): NativeAlarm => {
      const playlist = playlists.find((p) => p.id === a.playlistId);
      const byId = new Map(items.map((i) => [i.id, i]));
      const files = (playlist?.itemIds ?? [])
        .map((id) => byId.get(id))
        .filter((x) => !!x)
        .map((x) => audioUri(x!));
      return {
        id: a.id,
        hour: a.hour,
        minute: a.minute,
        days: a.days,
        enabled: a.enabled,
        label: playlist?.name ?? 'Bloom alarm',
        files,
        snoozeMinutes: a.snoozeMinutes,
      };
    },
    [items, playlists],
  );

  // Keep Android's schedule in step with what's saved, including playlist and recording changes.
  useEffect(() => {
    if (!loaded || !affLoaded || !plLoaded || !BloomAlarm) return;
    try {
      BloomAlarm.sync(alarms.map(toNative));
    } catch (e) {
      console.warn('Could not schedule alarms', e);
    }
  }, [alarms, loaded, affLoaded, plLoaded, toNative]);

  const save = useCallback(
    async (draft: AlarmDraft, id?: string) => {
      const existing = id ? ref.current.find((a) => a.id === id) : undefined;
      const alarm: Alarm = existing
        ? { ...existing, ...draft }
        : { ...draft, id: newId(), createdAt: Date.now() };
      const next = existing ? ref.current.map((a) => (a.id === id ? alarm : a)) : [...ref.current, alarm];
      next.sort((a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute));
      await commit(next);
      return alarm;
    },
    [commit],
  );

  const setEnabled = useCallback(
    (id: string, enabled: boolean) => commit(ref.current.map((a) => (a.id === id ? { ...a, enabled } : a))),
    [commit],
  );

  const removeMany = useCallback(
    async (ids: string[]) => {
      const gone = new Set(ids);
      await commit(ref.current.filter((a) => !gone.has(a.id)));
    },
    [commit],
  );
  const remove = useCallback((id: string) => removeMany([id]), [removeMany]);

  const test = useCallback(
    (draft: AlarmDraft) => {
      if (!BloomAlarm) return false;
      BloomAlarm.scheduleTest(toNative({ ...draft, id: 'test', enabled: true }), TEST_SECONDS);
      return true;
    },
    [toNative],
  );

  const value = useMemo(
    () => ({ alarms, loaded, canRing: !!BloomAlarm, save, setEnabled, remove, removeMany, test }),
    [alarms, loaded, save, setEnabled, remove, removeMany, test],
  );
  return <AlarmsContext.Provider value={value}>{children}</AlarmsContext.Provider>;
}

export function useAlarms() {
  const ctx = useContext(AlarmsContext);
  if (!ctx) throw new Error('useAlarms must be used inside AlarmsProvider');
  return ctx;
}
