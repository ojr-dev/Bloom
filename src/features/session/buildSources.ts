import type { AudioSource } from 'expo-audio';

export const DURATIONS_MIN = [1, 2, 5, 10, 15, 30, 60] as const;
export const GAPS_SEC = [0, 2, 5] as const;
export type GapSec = (typeof GAPS_SEC)[number];

// Short silent clips play between affirmations, so the phone's own player handles the
// pauses and keeps going with the screen locked.
const SILENCE: Record<Exclude<GapSec, 0>, AudioSource> = {
  2: require('../../../assets/audio/silence-2s.wav'),
  5: require('../../../assets/audio/silence-5s.wav'),
};

export type Track = { id: string; title: string; uri: string };

/**
 * Builds the playlist for a session: each affirmation, followed by a pause if one is chosen.
 * `owners[i]` says which affirmation track i belongs to (pauses belong to the one before them).
 * `isPause[i]` is true for the silent clips.
 */
export function buildSources(
  tracks: Track[],
  gap: GapSec,
): { sources: AudioSource[]; owners: number[]; isPause: boolean[] } {
  const sources: AudioSource[] = [];
  const owners: number[] = [];
  const isPause: boolean[] = [];
  tracks.forEach((t, i) => {
    sources.push({ uri: t.uri });
    owners.push(i);
    isPause.push(false);
    if (gap !== 0) {
      sources.push(SILENCE[gap]);
      owners.push(i);
      isPause.push(true);
    }
  });
  return { sources, owners, isPause };
}
