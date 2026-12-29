import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Chips } from '../../components/Chips';
import { AlarmDraft, SNOOZE_OPTIONS, TEST_SECONDS, useAlarms } from '../../features/alarms/AlarmsProvider';
import {
  DAY_LETTERS,
  DAY_NAMES,
  daysLabel,
  EVERY_DAY,
  formatTime,
  hasDay,
  nextOccurrence,
  timeUntil,
  toggleDay,
  WEEKDAYS,
} from '../../features/alarms/schedule';
import { usePlaylists } from '../../features/playlists/PlaylistsProvider';
import { getAndroidTimePicker } from '../../lib/timePicker';
import { colors, fonts, radius, space } from '../../theme';

export default function AlarmEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { alarms, save, remove, test, canRing } = useAlarms();
  const { playlists } = usePlaylists();
  const existing = alarms.find((a) => a.id === id);
  const isNew = !existing;

  const [draft, setDraft] = useState<AlarmDraft>(() =>
    existing
      ? {
          hour: existing.hour,
          minute: existing.minute,
          days: existing.days,
          playlistId: existing.playlistId,
          enabled: existing.enabled,
          snoozeMinutes: existing.snoozeMinutes,
        }
      : { hour: 7, minute: 0, days: WEEKDAYS, playlistId: playlists[0]?.id ?? null, enabled: true, snoozeMinutes: 9 },
  );
  const set = (patch: Partial<AlarmDraft>) => setDraft((d) => ({ ...d, ...patch }));

  // A new alarm picks the first playlist, even if playlists finish loading after the screen opens.
  const firstPlaylist = playlists[0]?.id ?? null;
  const pickedDefault = useRef(false);
  useEffect(() => {
    if (!isNew || pickedDefault.current || !firstPlaylist) return;
    pickedDefault.current = true;
    setDraft((d) => (d.playlistId ? d : { ...d, playlistId: firstPlaylist }));
  }, [isNew, firstPlaylist]);
  const { time, ampm } = formatTime(draft.hour, draft.minute);

  const [openPicker] = useState(getAndroidTimePicker);
  const pickTime = () => {
    if (!openPicker) return;
    const value = new Date();
    value.setHours(draft.hour, draft.minute, 0, 0);
    openPicker({
      value,
      mode: 'time',
      onChange: (event, date) => {
        if (event.type === 'set' && date) set({ hour: date.getHours(), minute: date.getMinutes() });
      },
    });
  };
  const nudge = (minutes: number) => {
    const total = (draft.hour * 60 + draft.minute + minutes + 1440) % 1440;
    set({ hour: Math.floor(total / 60), minute: total % 60 });
  };

  const inTwoMinutes = () => {
    const t = new Date(Date.now() + 2 * 60_000);
    set({ hour: t.getHours(), minute: t.getMinutes() });
  };

  const onSave = async () => {
    await save({ ...draft, enabled: true }, existing?.id);
    router.back();
  };

  const onDelete = () =>
    Alert.alert('Delete this alarm?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          if (existing) await remove(existing.id);
          router.back();
        },
      },
    ]);

  const onTest = () => {
    if (test(draft)) {
      Alert.alert(
        `Ringing in ${TEST_SECONDS} seconds`,
        'Lock your phone now to see it ring over the lock screen. This test does not change your saved alarm.',
      );
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.body}>
      <Stack.Screen options={{ title: isNew ? 'New alarm' : 'Edit alarm' }} />

      <View style={styles.timeCard}>
        {openPicker ? (
          <Pressable onPress={pickTime} accessibilityRole="button" accessibilityLabel={`Time ${time} ${ampm}. Change`}>
            <Text style={styles.time}>
              {time}
              <Text style={styles.ampm}> {ampm}</Text>
            </Text>
            <Text style={styles.hint}>Tap to change</Text>
          </Pressable>
        ) : (
          <View style={{ alignItems: 'center', gap: space.sm }}>
            <Text style={styles.time} accessibilityLabel={`Time ${time} ${ampm}`}>
              {time}
              <Text style={styles.ampm}> {ampm}</Text>
            </Text>
            <View style={styles.stepRow}>
              <Button label="−1 h" onPress={() => nudge(-60)} />
              <Button label="+1 h" onPress={() => nudge(60)} />
              <Button label="−5 min" onPress={() => nudge(-5)} />
              <Button label="+5 min" onPress={() => nudge(5)} />
            </View>
          </View>
        )}
        <Text style={styles.until}>{timeUntil(nextOccurrence(draft.hour, draft.minute, draft.days))}</Text>
        {__DEV__ ? (
          <View style={styles.dev}>
            <Text style={styles.devLabel}>Dev only</Text>
            <View style={styles.stepRow}>
              <Button label="−1 min" onPress={() => nudge(-1)} />
              <Button label="+1 min" onPress={() => nudge(1)} />
              <Button label="2 min from now" icon="flash-outline" onPress={inTwoMinutes} />
            </View>
          </View>
        ) : null}
      </View>

      <View style={{ gap: space.sm }}>
        <Text style={styles.label}>Repeat · {daysLabel(draft.days)}</Text>
        <View style={styles.dayRow}>
          {DAY_LETTERS.map((letter, day) => {
            const on = hasDay(draft.days, day);
            return (
              <Pressable
                key={day}
                onPress={() => set({ days: toggleDay(draft.days, day) })}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={DAY_NAMES[day]}
                style={[styles.day, on && styles.dayOn]}
              >
                <Text style={[styles.dayText, on && styles.dayTextOn]}>{letter}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.stepRow}>
          <Button label="Every day" onPress={() => set({ days: EVERY_DAY })} />
          <Button label="Weekdays" onPress={() => set({ days: WEEKDAYS })} />
          <Button label="Once" onPress={() => set({ days: 0 })} />
        </View>
      </View>

      <View style={{ gap: space.sm }}>
        <Text style={styles.label}>Playlist</Text>
        {playlists.length === 0 && (
          <Text style={styles.hint}>
            No playlists yet. Make one in the Library tab. Until then, the phone&apos;s alarm sound plays.
          </Text>
        )}
        <View accessibilityRole="radiogroup" accessibilityLabel="Playlist" style={{ gap: space.sm }}>
          {playlists.map((p) => {
            const on = p.id === draft.playlistId;
            return (
              <Pressable
                key={p.id}
                onPress={() => set({ playlistId: p.id })}
                accessibilityRole="radio"
                accessibilityState={{ selected: on, checked: on }}
                accessibilityLabel={`Playlist: ${p.name}`}
                style={[styles.option, on && styles.optionOn]}
              >
                <Text style={styles.optionText}>{p.name}</Text>
                <Text style={styles.hint}>
                  {p.itemIds.length === 0
                    ? 'Empty: phone alarm sound'
                    : `${p.itemIds.length} affirmation${p.itemIds.length === 1 ? '' : 's'}`}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Chips
        label="Snooze"
        options={SNOOZE_OPTIONS.map((m) => ({ value: m, text: `${m} min` }))}
        value={draft.snoozeMinutes}
        onChange={(v) => set({ snoozeMinutes: v })}
      />

      <Button label={isNew ? 'Save alarm' : 'Save changes'} icon="checkmark" kind="primary" onPress={onSave} />
      {canRing && <Button label={`Test (rings in ${TEST_SECONDS} s)`} icon="play-outline" onPress={onTest} />}
      {!isNew && <Button label="Delete alarm" icon="trash-outline" kind="danger" onPress={onDelete} />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { padding: space.md + 4, gap: space.lg, paddingBottom: space.xl * 2 },
  timeCard: {
    alignItems: 'center',
    gap: space.xs,
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: space.lg,
  },
  time: { fontFamily: fonts.heading, fontSize: 56, color: colors.ink, textAlign: 'center' },
  ampm: { fontFamily: fonts.bodyBold, fontSize: 22, color: colors.muted },
  hint: { fontFamily: fonts.body, fontSize: 14, color: colors.muted, textAlign: 'center' },
  until: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.accent },
  dev: { alignItems: 'center', gap: space.xs, marginTop: space.sm },
  devLabel: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.muted, textTransform: 'uppercase' },
  label: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.ink },
  stepRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  dayRow: { flexDirection: 'row', justifyContent: 'space-between' },
  day: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  dayText: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.ink },
  dayTextOn: { color: colors.card },
  option: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space.md,
    gap: 2,
  },
  optionOn: { borderColor: colors.petalDeep, borderWidth: 2 },
  optionText: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.ink },
});
