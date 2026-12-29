import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Chips } from '../components/Chips';
import { useAffirmations } from '../features/affirmations/AffirmationsProvider';
import { formatDuration } from '../features/affirmations/format';
import { audioUri } from '../features/affirmations/storage';
import { usePlaylists } from '../features/playlists/PlaylistsProvider';
import { isExpoGo } from '../lib/runtime';
import { DURATIONS_MIN, GapSec, GAPS_SEC } from '../features/session/buildSources';
import { useSession } from '../features/session/SessionProvider';
import { colors, fonts, radius, space } from '../theme';

export default function SessionScreen() {
  const { playlistId } = useLocalSearchParams<{ playlistId?: string }>();
  const session = useSession();
  const { playlists } = usePlaylists();
  const { items } = useAffirmations();
  const [minutes, setMinutes] = useState(session.settings.minutes);
  const [gap, setGap] = useState<GapSec>(session.settings.gap);

  useEffect(() => {
    setMinutes(session.settings.minutes);
    setGap(session.settings.gap);
  }, [session.settings]);

  const live = session.status === 'playing' || session.status === 'paused' || session.status === 'finishing';
  const showPlayer = live && (!playlistId || playlistId === session.playlistId);
  const id = playlistId ?? session.playlistId ?? undefined;
  const playlist = playlists.find((p) => p.id === id);

  if (showPlayer) {
    const paused = session.status === 'paused';
    const wrapping = session.status === 'finishing';
    const progress = session.totalMs ? 1 - session.remainingMs / session.totalMs : 0;
    return (
      <ScrollView style={styles.page} contentContainerStyle={styles.body}>
        <Stack.Screen options={{ title: 'Loop session' }} />
        <Text style={styles.kicker}>{session.playlistName}</Text>
        <View style={styles.clockCard}>
          <Text style={styles.clock} accessibilityLabel={`${formatDuration(session.remainingMs)} left`}>
            {formatDuration(session.remainingMs)}
          </Text>
          <Text style={styles.clockSub}>{paused ? 'Paused' : wrapping ? 'Finishing this affirmation…' : 'left'}</Text>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.round(progress * 100)}%` }]} />
          </View>
        </View>
        <View style={styles.now}>
          <Ionicons name="musical-note" size={18} color={colors.petalDeep} />
          <Text style={styles.nowText} numberOfLines={2}>
            Now: {session.currentTitle}
          </Text>
        </View>
        <View style={styles.controls}>
          <View style={{ flex: 1 }}>
            {wrapping ? null : paused ? (
              <Button label="Resume" icon="play" kind="primary" onPress={session.resume} />
            ) : (
              <Button label="Pause" icon="pause" kind="primary" onPress={session.pause} />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Button label="Stop" icon="stop" onPress={session.stop} />
          </View>
        </View>
        {__DEV__ && !wrapping ? (
          <View style={styles.dev}>
            <Text style={styles.devLabel}>Dev only</Text>
            <Button label="Skip to last 15s" icon="play-forward" onPress={session.devSkipToEnd} />
          </View>
        ) : null}
        <Text style={styles.note}>
          {isExpoGo()
            ? 'Keep the screen on while testing in Expo Go. Screen-off playback works in the Bloom app build.'
            : 'You can lock your phone. Your affirmations keep playing.'}
        </Text>
      </ScrollView>
    );
  }

  if (session.status === 'finished' && (!playlistId || playlistId === session.playlistId)) {
    return (
      <View style={[styles.page, styles.body, { justifyContent: 'center', alignItems: 'center' }]}>
        <Stack.Screen options={{ title: 'Loop session' }} />
        <Ionicons name="flower-outline" size={48} color={colors.petalDeep} />
        <Text style={styles.done} accessibilityRole="header">
          Session complete
        </Text>
        <Text style={styles.note}>Well done for showing up for yourself.</Text>
        <Button
          label="Done"
          kind="primary"
          onPress={() => {
            session.dismiss();
            if (router.canGoBack()) router.back();
          }}
        />
      </View>
    );
  }

  const byId = new Map(items.map((a) => [a.id, a]));
  const tracks = (playlist?.itemIds ?? [])
    .map((i) => byId.get(i))
    .filter((a) => !!a)
    .map((a) => ({ id: a.id, title: a.title, uri: audioUri(a) }));

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.body}>
      <Stack.Screen options={{ title: 'Loop session' }} />
      <Text style={styles.title} accessibilityRole="header">
        {playlist?.name ?? 'Loop session'}
      </Text>
      <Text style={[styles.note, styles.left]}>
        {tracks.length
          ? `${tracks.length} ${tracks.length === 1 ? 'affirmation' : 'affirmations'} on repeat`
          : 'Add affirmations to this playlist first.'}
      </Text>
      <Chips
        label="Length"
        value={minutes}
        onChange={setMinutes}
        options={DURATIONS_MIN.map((m) => ({ value: m, text: `${m} min` }))}
      />
      <Chips
        label="Pause between"
        value={gap}
        onChange={setGap}
        options={GAPS_SEC.map((g) => ({ value: g, text: g === 0 ? 'None' : `${g} sec` }))}
      />
      {live ? <Text style={[styles.note, styles.left]}>Starting this will end the session that is playing now.</Text> : null}
      <Button
        label="Start session"
        icon="play"
        kind="primary"
        disabled={!tracks.length || !playlist}
        onPress={() =>
          playlist && session.start({ playlistId: playlist.id, playlistName: playlist.name, tracks, minutes, gap })
        }
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  body: { padding: space.md + 4, gap: space.lg - 4, paddingBottom: space.xl * 2 },
  title: { fontFamily: fonts.heading, fontSize: 30, color: colors.ink },
  kicker: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.muted, textAlign: 'center' },
  note: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.muted, textAlign: 'center' },
  clockCard: {
    alignItems: 'center',
    gap: space.xs,
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingVertical: space.xl,
    paddingHorizontal: space.lg,
  },
  clock: { fontFamily: fonts.heading, fontSize: 64, color: colors.ink },
  clockSub: { fontFamily: fonts.body, fontSize: 15, color: colors.muted },
  track: { alignSelf: 'stretch', height: 8, borderRadius: 4, backgroundColor: colors.line, marginTop: space.md },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.petalDeep },
  now: { flexDirection: 'row', alignItems: 'center', gap: space.sm, justifyContent: 'center' },
  nowText: { fontFamily: fonts.bodyMedium, fontSize: 16, color: colors.ink, flexShrink: 1 },
  controls: { flexDirection: 'row', gap: space.sm },
  left: { textAlign: 'left', marginTop: -space.sm },
  dev: { gap: space.xs, alignItems: 'center', borderTopWidth: 1, borderTopColor: colors.line, paddingTop: space.md },
  devLabel: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.muted },
  done: { fontFamily: fonts.heading, fontSize: 28, color: colors.ink },
});
