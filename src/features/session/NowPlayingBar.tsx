import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, fonts, radius, space } from '../../theme';
import { formatDuration } from '../affirmations/format';
import { useOptionalSession } from './SessionProvider';

/** Shown at the top of each tab while a loop session is running. Tap to go back to it. */
export function NowPlayingBar() {
  const s = useOptionalSession();
  if (!s || (s.status !== 'playing' && s.status !== 'paused' && s.status !== 'finishing')) return null;
  const label = `${s.status === 'paused' ? 'Paused' : 'Playing'}: ${s.playlistName}, ${formatDuration(s.remainingMs)} left`;
  return (
    <Pressable
      onPress={() => router.push('/session')}
      accessibilityRole="button"
      accessibilityLabel={`${label}. Open session`}
      style={styles.bar}
    >
      <Ionicons name={s.status === 'paused' ? 'pause' : 'musical-notes'} size={18} color={colors.card} />
      <Text style={styles.text} numberOfLines={1}>
        {label}
      </Text>
      <Ionicons name="chevron-forward" size={18} color={colors.card} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 48,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: colors.petalDeep,
  },
  text: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 14, color: colors.card },
});
