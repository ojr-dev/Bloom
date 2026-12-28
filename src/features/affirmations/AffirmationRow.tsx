import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, space } from '../../theme';
import { formatDuration } from './format';
import type { Affirmation } from './types';

type Props = {
  item: Affirmation;
  playing: boolean;
  onPlay: () => void;
  onRename: () => void;
  onDelete: () => void;
};

export function AffirmationRow({ item, playing, onPlay, onRename, onDelete }: Props) {
  return (
    <View style={styles.row}>
      <Pressable
        onPress={onPlay}
        accessibilityRole="button"
        accessibilityLabel={`${playing ? 'Stop' : 'Play'} ${item.title}`}
        style={[styles.play, playing && styles.playOn]}
      >
        <Ionicons name={playing ? 'pause' : 'play'} size={22} color={playing ? colors.card : colors.petalDeep} />
      </Pressable>
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={2}>
          {item.title}
        </Text>
        <Text style={styles.meta}>{formatDuration(item.durationMs)}</Text>
      </View>
      <Pressable onPress={onRename} accessibilityRole="button" accessibilityLabel={`Rename ${item.title}`} style={styles.icon}>
        <Ionicons name="create-outline" size={22} color={colors.muted} />
      </Pressable>
      <Pressable onPress={onDelete} accessibilityRole="button" accessibilityLabel={`Delete ${item.title}`} style={styles.icon}>
        <Ionicons name="trash-outline" size={22} color={colors.muted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: space.sm,
    paddingHorizontal: space.sm + 4,
  },
  play: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: colors.petalDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playOn: { backgroundColor: colors.petalDeep },
  text: { flex: 1, gap: 2, paddingLeft: space.xs },
  title: { fontFamily: fonts.bodyMedium, fontSize: 16, color: colors.ink },
  meta: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
