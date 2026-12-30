import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, space } from '../../theme';
import { clockTime, dayKey } from './dates';
import { useEmotions } from './EmotionsProvider';
import { useJournal } from './JournalProvider';

/** Tap an emotion to log it. It saves right away, and a day can have many. */
export function MoodCheckIn({ date }: { date: string }) {
  const { emotions, find } = useEmotions();
  const { entries, addCheckIn, removeCheckIn } = useJournal();
  const logged = entries[date]?.checkIns ?? [];

  return (
    <View style={{ gap: space.sm }}>
      <View style={styles.head}>
        <Text style={styles.label}>{date === dayKey() ? 'How are you feeling now?' : 'How did you feel?'}</Text>
        <Pressable
          onPress={() => router.push('/emotions')}
          accessibilityRole="button"
          accessibilityLabel="Edit emotions and colors"
          style={styles.edit}
        >
          <Ionicons name="color-palette-outline" size={18} color={colors.accent} />
          <Text style={styles.editText}>Edit</Text>
        </Pressable>
      </View>
      <View style={styles.row}>
        {emotions.map((e) => (
          <Pressable
            key={e.id}
            onPress={() => addCheckIn(date, e.id)}
            accessibilityRole="button"
            accessibilityLabel={`Log ${e.label}`}
            style={({ pressed }) => [styles.chip, pressed && { opacity: 0.7 }]}
          >
            <View style={[styles.dot, { backgroundColor: e.color }]} />
            <Text style={styles.chipText}>{e.label}</Text>
          </Pressable>
        ))}
      </View>
      {logged.length > 0 && <Text style={styles.hint}>Logged. Tap one to remove it.</Text>}
      <View style={styles.row}>
        {logged.map((c) => {
          const e = find(c.emotionId);
          return (
            <Pressable
              key={c.id}
              onPress={() => removeCheckIn(date, c.id)}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${e.label}${c.at ? `, ${clockTime(c.at)}` : ''}`}
              style={[styles.chip, styles.logged]}
            >
              <View style={[styles.smallDot, { backgroundColor: e.color }]} />
              <Text style={styles.loggedText}>
                {e.label}
                {c.at ? ` ${clockTime(c.at)}` : ''}
              </Text>
              <Ionicons name="close" size={16} color={colors.muted} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.ink },
  edit: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: 44, paddingHorizontal: space.sm },
  editText: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.accent },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 44,
    paddingLeft: space.sm,
    paddingRight: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  logged: { paddingRight: space.sm, backgroundColor: colors.paper },
  dot: { width: 26, height: 26, borderRadius: 13 },
  smallDot: { width: 14, height: 14, borderRadius: 7 },
  chipText: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.ink },
  loggedText: { fontFamily: fonts.body, fontSize: 14, color: colors.ink },
  hint: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
});
