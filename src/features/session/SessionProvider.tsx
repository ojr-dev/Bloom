import { AudioPlaylist, createAudioPlaylist, setAudioModeAsync } from 'expo-audio';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { readJson, writeJson } from '../../lib/jsonFile';
import { isExpoGo } from '../../lib/runtime';
import { buildSources, GapSec, Track } from './buildSources';

export const FADE_MS = 10_000;
const TICK_MS = 500;
const SETTINGS = 'session-settings.json';

export type SessionSettings = { minutes: number; gap: GapSec };
export type SessionStatus = 'idle' | 'playing' | 'paused' | 'finished';

type State = {
  status: SessionStatus;
  playlistId: string | null;
  playlistName: string;
  totalMs: number;
  remainingMs: number;
  currentTitle: string;
};

type Ctx = State & {
  settings: SessionSettings;
  start: (p: { playlistId: string; playlistName: string; tracks: Track[] } & SessionSettings) => Promise<void>;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  dismiss: () => void;
};

const idle: State = { status: 'idle', playlistId: null, playlistName: '', totalMs: 0, remainingMs: 0, currentTitle: '' };
const SessionContext = createContext<Ctx | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(idle);
  const [settings, setSettings] = useState<SessionSettings>({ minutes: 10, gap: 2 });
  const player = useRef<AudioPlaylist | null>(null);
  const owners = useRef<number[]>([]);
  const titles = useRef<string[]>([]);
  const endAt = useRef(0);
  const left = useRef(0);
  const statusRef = useRef<SessionStatus>('idle');

  useEffect(() => {
    readJson<Partial<SessionSettings>>(SETTINGS, {}).then((s) => setSettings((d) => ({ ...d, ...s })));
  }, []);

  const release = useCallback((finished: boolean) => {
    const p = player.current;
    player.current = null;
    if (p) {
      try {
        p.pause();
        if (!isExpoGo()) p.clearLockScreenControls();
        p.destroy();
      } catch {}
      setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false }).catch(() => {});
    }
    statusRef.current = finished ? 'finished' : 'idle';
    setState((s) => (finished ? { ...s, status: 'finished', remainingMs: 0 } : idle));
  }, []);

  // One clock for countdown, fade-out and "now playing". It works from the wall clock,
  // so it catches up correctly when the app comes back from the background.
  useEffect(() => {
    if (state.status !== 'playing') return;
    const t = setInterval(() => {
      const p = player.current;
      if (!p || statusRef.current !== 'playing') return;
      const remaining = endAt.current - Date.now();
      if (remaining <= 0) {
        release(true);
        return;
      }
      p.volume = remaining < FADE_MS ? Math.max(0, remaining / FADE_MS) : 1;
      const owner = owners.current[p.currentIndex] ?? 0;
      setState((s) => ({ ...s, remainingMs: remaining, currentTitle: titles.current[owner] ?? '' }));
    }, TICK_MS);
    return () => clearInterval(t);
  }, [state.status, release]);

  useEffect(() => () => release(false), [release]);

  const start: Ctx['start'] = useCallback(
    async ({ playlistId, playlistName, tracks, minutes, gap }) => {
      if (!tracks.length) return;
      if (player.current) release(false);
      const next = { minutes, gap };
      setSettings(next);
      writeJson(SETTINGS, next).catch(() => {});

      await setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: true,
        interruptionMode: 'doNotMix',
        allowsRecording: false,
      });
      const built = buildSources(tracks, gap);
      owners.current = built.owners;
      titles.current = tracks.map((t) => t.title);
      const p = createAudioPlaylist({ sources: built.sources, loop: 'all' });
      p.volume = 1;
      // Android needs the lock screen controls on before play() to keep going with the screen off.
      // Expo Go has no background audio service, so this only runs in the real app build.
      if (!isExpoGo()) p.setActiveForLockScreen(true, { title: playlistName, artist: 'Bloom loop session' });
      p.play();
      player.current = p;

      const total = minutes * 60_000;
      endAt.current = Date.now() + total;
      statusRef.current = 'playing';
      setState({
        status: 'playing',
        playlistId,
        playlistName,
        totalMs: total,
        remainingMs: total,
        currentTitle: tracks[0].title,
      });
    },
    [release],
  );

  const pause = useCallback(() => {
    if (statusRef.current !== 'playing' || !player.current) return;
    left.current = Math.max(0, endAt.current - Date.now());
    player.current.pause();
    statusRef.current = 'paused';
    setState((s) => ({ ...s, status: 'paused', remainingMs: left.current }));
  }, []);

  const resume = useCallback(() => {
    if (statusRef.current !== 'paused' || !player.current) return;
    endAt.current = Date.now() + left.current;
    player.current.play();
    statusRef.current = 'playing';
    setState((s) => ({ ...s, status: 'playing' }));
  }, []);

  const stop = useCallback(() => release(false), [release]);
  const dismiss = useCallback(() => {
    statusRef.current = 'idle';
    setState(idle);
  }, []);

  const value = useMemo(
    () => ({ ...state, settings, start, pause, resume, stop, dismiss }),
    [state, settings, start, pause, resume, stop, dismiss],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside SessionProvider');
  return ctx;
}

/** For shared UI that may render outside the app's providers. */
export function useOptionalSession() {
  return useContext(SessionContext);
}
