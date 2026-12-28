import Ionicons from '@expo/vector-icons/Ionicons';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, space } from '../../theme';
import { useAffirmations } from './AffirmationsProvider';
import { formatDuration } from './format';
import type { Affirmation } from './types';

const MIN_MS = 700;

type Props = { onStart?: () => void; onSaved?: (item: Affirmation) => void };

export function Recorder({ onStart, onSaved }: Props) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder);
  const { add } = useAffirmations();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const recording = state.isRecording;

  async function start() {
    setMessage(null);
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      setMessage('Bloom needs the microphone to record. You can allow it in your phone settings.');
      return;
    }
    onStart?.();
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
  }

  async function stop() {
    setBusy(true);
    const duration = state.durationMillis;
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      const uri = recorder.uri;
      if (!uri || duration < MIN_MS) {
        setMessage('That was too short. Hold on a little longer next time.');
        return;
      }
      const item = await add(uri, duration);
      onSaved?.(item);
    } catch {
      setMessage('Something went wrong saving that recording. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.card}>
      <Pressable
        onPress={recording ? stop : start}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel={recording ? 'Stop recording' : 'Record an affirmation'}
        style={({ pressed }) => [styles.btn, recording && styles.btnOn, pressed && { opacity: 0.85 }]}
      >
        <Ionicons name={recording ? 'stop' : 'mic'} size={30} color={colors.card} />
      </Pressable>
      <View style={styles.text}>
        <Text style={styles.label}>{recording ? 'Recording…' : 'Record an affirmation'}</Text>
        <Text style={styles.hint}>
          {recording ? formatDuration(state.durationMillis) : 'Say something kind to yourself, then tap stop.'}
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
