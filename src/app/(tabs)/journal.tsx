import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Screen } from '../../components/Screen';
import { addDays, dayKey, dayLabel, weekdayLetter } from '../../features/journal/dates';
import { EntryEditor } from '../../features/journal/EntryEditor';
import { isFilled, MOODS, streak, useJournal } from '../../features/journal/JournalProvider';
import { colors, fonts, moodColors, radius, space } from '../../theme';

export default function JournalScreen() {
  const { entries, list, loaded } = useJournal();
  const today = dayKey();
  const week = [6, 5, 4, 3, 2, 1, 0].map((n) => addDays(today, -n));
  const days = streak(entries, today);
  const past = list.filter((e) => e.date !== today);

  const open = (date: string) => router.push({ pathname: '/journal/[date]', params: { date } });

  return (
    <Screen title="Journal" subtitle="Three good things, every evening">
      <View style={styles.card}>
        <View style={styles.weekRow}>
          {week.map((d) => {
            const e = entries[d];
            const mood = e?.mood;
            const filled = !!e && isFilled(e);
            const label = `${dayLabel(d, today)}: ${mood ? MOODS[mood - 1].label : filled ? 'written' : 'no entry'}`;
            return (
              <Pressable
                key={d}
                onPress={() => (d === today ? undefined : open(d))}
                accessibilityRole="button"
                accessibilityLabel={label}
                style={styles.day}
              >
                <View
                  style={[
                    styles.dayDot,
                    mood ? { backgroundColor: moodColors[mood - 1] } : filled ? styles.dayDotWritten : null,
                    d === today && styles.dayDotToday,
                  ]}
                />
                <Text style={[styles.dayText, d === today && styles.dayTextToday]}>{weekdayLetter(d)}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.streak}>
          {days === 0 ? 'Write today to start a streak' : `${days}-day streak`}
        </Text>
      </View>

      <Text style={styles.section} accessibilityRole="header">
        Today
      </Text>
      {loaded && <EntryEditor key={today} date={today} />}

      {past.length > 0 && (
        <Text style={styles.section} accessibilityRole="header">
          Earlier
        </Text>
      )}
      {past.map((e) => (
        <Pressable
          key={e.date}
          onPress={() => open(e.date)}
          style={styles.entry}
          accessibilityRole="button"
          accessibilityLabel={`Open ${dayLabel(e.date, today)}`}
        >
          <View style={styles.entryHead}>
            {e.mood ? <View style={[styles.smallDot, { backgroundColor: moodColors[e.mood - 1] }]} /> : null}
            <Text style={styles.entryDate}>{dayLabel(e.date, today)}</Text>
            {e.mood ? <Text style={styles.entryMood}>{MOODS[e.mood - 1].label}</Text> : null}
          </View>
          {e.gratitude.map((g, i) => (
            <Text key={i} style={styles.entryLine} numberOfLines={1}>
              {i + 1}. {g}
            </Text>
          ))}
          {e.note ? (
            <Text style={styles.entryNote} numberOfLines={2}>
              {e.note}
            </Text>
          ) : null}
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space.md,
    gap: space.sm,
  },
  weekRow: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: space.xs, minWidth: 40, minHeight: 44 },
  dayDot: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.line },
  dayDotWritten: { backgroundColor: colors.petal },
  dayDotToday: { borderWidth: 2, borderColor: colors.ink },
  dayText: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  dayTextToday: { fontFamily: fonts.bodyBold, color: colors.ink },
  streak: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.accent, textAlign: 'center' },
  section: { fontFamily: fonts.heading, fontSize: 20, color: colors.ink, marginTop: space.sm },
  entry: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space.md,
    gap: 4,
  },
  entryHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: 2 },
  smallDot: { width: 14, height: 14, borderRadius: 7 },
  entryDate: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.ink, flex: 1 },
  entryMood: { fontFamily: fonts.body, fontSize: 14, color: colors.muted },
  entryLine: { fontFamily: fonts.body, fontSize: 15, color: colors.ink },
  entryNote: { fontFamily: fonts.body, fontSize: 14, color: colors.muted, fontStyle: 'italic' },
});
