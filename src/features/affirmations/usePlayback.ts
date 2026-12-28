import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useCallback, useEffect, useState } from 'react';
import { audioUri } from './storage';
import type { Affirmation } from './types';

// One shared player for the Library: tap an affirmation to play it, tap again to stop.
export function usePlayback() {
  const player = useAudioPlayer();
  const status = useAudioPlayerStatus(player);
  const [playingId, setPlayingId] = useState<string | null>(null);

  useEffect(() => {
    if (status.didJustFinish) {
      setPlayingId(null);
      player.seekTo(0).catch(() => {});
    }
  }, [status.didJustFinish, player]);

  const stop = useCallback(() => {
    player.pause();
    setPlayingId(null);
  }, [player]);

  const toggle = useCallback(
    (item: Affirmation) => {
      if (playingId === item.id) {
        stop();
        return;
      }
      player.replace({ uri: audioUri(item) });
      player.play();
      setPlayingId(item.id);
    },
    [player, playingId, stop],
  );

  return { playingId, toggle, stop };
}
