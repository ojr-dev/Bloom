import Ionicons from '@expo/vector-icons/Ionicons';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, space } from '../../theme';
import { useAffirmations } from './AffirmationsProvider';
import { formatDuration } from './format';
import type { Affirmation } from './types';

export const MIN_RECORDING_MS = 2000;

// The recorder only reports its state every ~500 ms, so the button keeps its own phase
// and timer. Otherwise a quick second tap would try to start a recording that is
// already running.
type Phase = 'idle' | 'starting' | 'recording' | 'saving';

type Props = { onStart?: () => void; onSaved?: (item: Affirmation) => void };

export function Recorder({ onStart, onSaved }: Props) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder);
  const { add } = useAffirmations();
  const [phase, setPhase] = useState<Phase>('idle');
  const [message, setMessage] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const startedAt = useRef(0);
  const phaseRef = useRef<Phase>('idle');

  const go = (p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  };

  useEffect(() => {
    if (phase !== 'recording') return;
    const t = setInterval(() => setElapsed(Date.now() - startedAt.current), 250);
    return () => clearInterval(t);
  }, [phase]);

  async function start() {
    if (phaseRef.current !== 'idle') return;
    go('starting');
    setMessage(null);
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        setMessage('Bloom needs the microphone to record. You can allow it in your phone settings.');
        go('idle');
        return;
      }
      onStart?.();
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      startedAt.current = Date.now();
      setElapsed(0);
      go('recording');
    } catch {
      setMessage('The microphone could not start. Please try again.');
      await recorder.stop().catch(() => {});
      go('idle');
    }
  }

  async function stop() {
    if (phaseRef.current !== 'recording') return;
    go('saving');
    const duration = Math.max(Date.now() - startedAt.current, state.durationMillis);
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      const uri = recorder.uri;
      if (!uri || duration < MIN_RECORDING_MS) {
        setMessage('That was too short. Recordings need at least 2 seconds.');
        return;
      }
      const item = await add(uri, duration);
      onSaved?.(item);
    } catch {
      setMessage('Something went wrong saving that recording. Please try again.');
    } finally {
      go('idle');
    }
  }

  const recording = phase === 'recording';
  const busy = phase === 'starting' || phase === 'saving';

  return (
    <View style={styles.card}>
      <Pressable
        onPress={recording ? stop : start}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel={recording ? 'Stop recording' : 'Record an affirmation'}
        accessibilityState={{ disabled: busy }}
        style={({ pressed }) => [styles.btn, recording && styles.btnOn, (pressed || busy) && { opacity: 0.8 }]}
      >
        <Ionicons name={recording ? 'stop' : 'mic'} size={30} color={colors.card} />
      </Pressable>
      <View style={styles.text}>
        <Text style={styles.label}>{recording ? 'Recording…' : 'Record an affirmation'}</Text>
        <Text style={styles.hint}>
          {recording
            ? formatDuration(Math.max(elapsed, state.durationMillis))
            : 'Say something kind to yourself, then tap stop.'}
        </Text>
        {message ? (
          <Text style={styles.message} accessibilityLiveRegion="polite">
            {message}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: space.md,
  },
  btn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.petalDeep,
  },
  btnOn: { backgroundColor: colors.ink },
  text: { flex: 1, gap: 2 },
  label: { fontFamily: fonts.bodyBold, fontSize: 17, color: colors.ink },
  hint: { fontFamily: fonts.body, fontSize: 14, color: colors.muted },
  message: { fontFamily: fonts.body, fontSize: 14, color: colors.accent, marginTop: space.xs },
});
