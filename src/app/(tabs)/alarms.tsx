import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Screen } from '../../components/Screen';
import { useAlarms } from '../../features/alarms/AlarmsProvider';
import { PermissionsCard } from '../../features/alarms/PermissionsCard';
import { daysLabel, formatTime, nextOccurrence, timeUntil } from '../../features/alarms/schedule';
import { usePlaylists } from '../../features/playlists/PlaylistsProvider';
import { colors, fonts, radius, space } from '../../theme';

export default function AlarmsScreen() {
  const { alarms, loaded, canRing, setEnabled } = useAlarms();
  const { playlists } = usePlaylists();
  const [now, setNow] = useState(() => new Date());

  // Keep "Rings in …" fresh.
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  return (
    <Screen title="Alarms" subtitle="Wake up to your own voice">
      {!canRing && (
        <View style={styles.note}>
          <Text style={styles.noteText}>
            Alarms only ring in the Bloom app build, not in Expo Go or a browser. You can still set them up here.
          </Text>
        </View>
      )}
      <PermissionsCard />

      <Button label="New alarm" icon="add" kind="primary" onPress={() => router.push('/alarm/new')} />

      {loaded && alarms.length === 0 && (
        <Text style={styles.empty}>No alarms yet. Pick a time and a playlist, and Bloom will wake you with it.</Text>
      )}

      {alarms.map((a) => {
        const { time, ampm } = formatTime(a.hour, a.minute);
        const playlist = playlists.find((p) => p.id === a.playlistId);
        const what = !playlist
          ? 'No playlist: phone alarm sound'
          : playlist.itemIds.length === 0
            ? `${playlist.name} (empty): phone alarm sound`
            : playlist.name;
        const when = a.enabled ? timeUntil(nextOccurrence(a.hour, a.minute, a.days, now), now) : 'Off';
        return (
          <View key={a.id} style={[styles.row, !a.enabled && styles.rowOff]}>
            <Pressable
              style={styles.rowMain}
              onPress={() => router.push({ pathname: '/alarm/[id]', params: { id: a.id } })}
              accessibilityRole="button"
              accessibilityLabel={`Edit alarm ${time} ${ampm}`}
            >
              <Text style={styles.time}>
                {time}
                <Text style={styles.ampm}> {ampm}</Text>
              </Text>
              <Text style={styles.meta}>
                {daysLabel(a.days)} · {what}
              </Text>
              <Text style={[styles.meta, a.enabled && styles.when]}>{when}</Text>
            </Pressable>
            <Switch
              value={a.enabled}
              onValueChange={(v) => setEnabled(a.id, v)}
              accessibilityLabel={`Alarm ${time} ${ampm} on`}
              trackColor={{ true: colors.petalDeep, false: colors.line }}
              thumbColor={colors.card}
            />
          </View>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  note: { backgroundColor: colors.card, borderColor: colors.line, borderWidth: 1, borderRadius: radius.md, padding: space.md },
  noteText: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.muted },
  empty: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.muted },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space.md,
  },
  rowOff: { opacity: 0.6 },
  rowMain: { flex: 1, gap: 2 },
  time: { fontFamily: fonts.heading, fontSize: 34, color: colors.ink },
  ampm: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.muted },
  meta: { fontFamily: fonts.body, fontSize: 14, color: colors.muted },
  when: { color: colors.accent, fontFamily: fonts.bodyBold },
});
