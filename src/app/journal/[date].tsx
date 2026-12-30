import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Alert, ScrollView, StyleSheet } from 'react-native';
import { Button } from '../../components/Button';
import { dayLabel } from '../../features/journal/dates';
import { EntryEditor } from '../../features/journal/EntryEditor';
import { DayColors } from '../../features/journal/DayColors';
import { MoodCheckIn } from '../../features/journal/MoodCheckIn';
import { useJournal } from '../../features/journal/JournalProvider';
import { space } from '../../theme';

export default function JournalDay() {
  const { date } = useLocalSearchParams<{ date: string }>();
  const { entries, loaded, remove } = useJournal();
  const exists = !!entries[date];

  const onDelete = () =>
    Alert.alert('Delete this entry?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await remove(date);
          router.back();
        },
      },
    ]);

  return (
    <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: dayLabel(date) }} />
      {exists && <DayColors checkIns={entries[date].checkIns} />}
      {loaded && <MoodCheckIn date={date} />}
      {loaded && <EntryEditor key={date} date={date} onSaved={() => router.back()} />}
      {exists && <Button label="Delete entry" icon="trash-outline" kind="danger" onPress={onDelete} />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { padding: space.md + 4, gap: space.lg, paddingBottom: space.xl * 2 },
});
