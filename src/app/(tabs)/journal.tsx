import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Screen } from '../../components/Screen';
import { blendColors } from '../../features/journal/blend';
import { dayLabel } from '../../features/journal/dates';
import { useEmotions } from '../../features/journal/EmotionsProvider';
import { EntryEditor } from '../../features/journal/EntryEditor';
import { useJournal } from '../../features/journal/JournalProvider';
import { MoodChart } from '../../features/journal/MoodChart';
import { MoodCheckIn } from '../../features/journal/MoodCheckIn';
import { useToday } from '../../features/journal/useToday';
import { colors, fonts, radius, space } from '../../theme';

export default function JournalScreen() {
  const { list, loaded } = useJournal();
  const { find } = useEmotions();
  const today = useToday();
  // Past midnight, moods go to the new day, but unsaved writing stays with the day it was started on.
  const [writingDay, setWritingDay] = useState(today);
  const [dirty, setDirty] = useState(false);
  if (writingDay !== today && !dirty) setWritingDay(today);
  const past = list.filter((e) => e.date !== today);

  const open = (date: string) => router.push({ pathname: '/journal/[date]', params: { date } });

  return (
    <Screen title="Journal" subtitle="Your moods and three good things">
      {loaded && <MoodCheckIn date={today} />}
      {loaded && <MoodChart key={`chart-${today}`} today={today} onOpenDay={open} />}

      <Text style={styles.section} accessibilityRole="header">
        {dayLabel(writingDay, today)}
      </Text>
      {loaded && <EntryEditor key={`writing-${writingDay}`} date={writingDay} onDirtyChange={setDirty} />}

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
            {e.checkIns.length ? (
              <View
                style={[
                  styles.smallDot,
                  { backgroundColor: blendColors(e.checkIns.map((c) => find(c.emotionId).color)) },
                ]}
              />
            ) : null}
            <Text style={styles.entryDate}>{dayLabel(e.date, today)}</Text>
            <Text style={styles.entryMood} numberOfLines={1}>
              {[...new Set(e.checkIns.map((c) => find(c.emotionId).label))].join(', ')}
            </Text>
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
  entryDate: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.ink },
  entryMood: { flex: 1, textAlign: 'right', fontFamily: fonts.body, fontSize: 14, color: colors.muted },
  entryLine: { fontFamily: fonts.body, fontSize: 15, color: colors.ink },
  entryNote: { fontFamily: fonts.body, fontSize: 14, color: colors.muted, fontStyle: 'italic' },
});
