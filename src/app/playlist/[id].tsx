import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { useAffirmations } from '../../features/affirmations/AffirmationsProvider';
import { formatDuration } from '../../features/affirmations/format';
import { RenameDialog } from '../../features/affirmations/RenameDialog';
import { usePlayback } from '../../features/affirmations/usePlayback';
import { AddItemsSheet } from '../../features/playlists/AddItemsSheet';
import { usePlaylists } from '../../features/playlists/PlaylistsProvider';
import { colors, fonts, radius, space } from '../../theme';

export default function PlaylistScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { playlists, loaded, rename, remove, addItems, removeItem, move } = usePlaylists();
  const { items } = useAffirmations();
  const { playingId, toggle, stop } = usePlayback();
  const [renaming, setRenaming] = useState(false);
  const [adding, setAdding] = useState(false);

  const playlist = playlists.find((p) => p.id === id);
  if (!playlist) {
    return (
      <View style={styles.missing}>
        <Stack.Screen options={{ title: 'Playlist' }} />
        <Text style={styles.empty}>{loaded ? 'This playlist no longer exists.' : ''}</Text>
      </View>
    );
  }

  const byId = new Map(items.map((a) => [a.id, a]));
  const entries = playlist.itemIds.map((i) => byId.get(i)).filter((a) => !!a);
  const total = entries.reduce((ms, a) => ms + a.durationMs, 0);
  const choices = items.filter((a) => !playlist.itemIds.includes(a.id));

  function confirmDelete() {
    Alert.alert('Delete this playlist?', `"${playlist!.name}" will be deleted. Your recordings stay in the Library.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          stop();
          await remove(playlist!.id);
          router.back();
        },
      },
    ]);
  }

  return (
    <ScrollView style={{ backgroundColor: colors.paper }} contentContainerStyle={styles.body}>
      <Stack.Screen options={{ title: playlist.name }} />
      <View style={{ gap: 4 }}>
        <Text style={styles.title} accessibilityRole="header">
          {playlist.name}
        </Text>
        <Text style={styles.meta}>
          {entries.length} {entries.length === 1 ? 'affirmation' : 'affirmations'} · {formatDuration(total)}
        </Text>
      </View>

      <Button
        label="Start loop session"
        icon="repeat"
        kind="primary"
        disabled={entries.length === 0}
        onPress={() => {
          stop();
          router.push({ pathname: '/session', params: { playlistId: playlist.id } });
        }}
      />

      <View style={styles.actions}>
        <Button label="Add affirmations" icon="add" onPress={() => setAdding(true)} />
        <Button label="Rename" icon="create-outline" onPress={() => setRenaming(true)} />
        <Button label="Delete" icon="trash-outline" kind="danger" onPress={confirmDelete} />
      </View>

      {entries.length === 0 ? (
        <Text style={styles.empty}>This playlist is empty. Add affirmations to hear them in order.</Text>
      ) : null}

      <View style={{ gap: space.sm }}>
        {entries.map((a, i) => {
          const playing = playingId === a.id;
          return (
            <View key={a.id} style={styles.row}>
              <Text style={styles.num}>{i + 1}</Text>
              <Pressable
                onPress={() => toggle(a)}
                accessibilityRole="button"
                accessibilityLabel={`${playing ? 'Stop' : 'Play'} ${a.title}`}
                style={[styles.play, playing && styles.playOn]}
              >
                <Ionicons name={playing ? 'pause' : 'play'} size={20} color={playing ? colors.card : colors.petalDeep} />
              </Pressable>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle} numberOfLines={2}>
                  {a.title}
                </Text>
                <Text style={styles.meta}>{formatDuration(a.durationMs)}</Text>
              </View>
              <IconBtn icon="chevron-up" label={`Move ${a.title} up`} disabled={i === 0} onPress={() => move(playlist.id, i, -1)} />
              <IconBtn
                icon="chevron-down"
                label={`Move ${a.title} down`}
                disabled={i === entries.length - 1}
                onPress={() => move(playlist.id, i, 1)}
              />
              <IconBtn
                icon="close"
                label={`Remove ${a.title} from playlist`}
                onPress={() => {
                  if (playing) stop();
                  removeItem(playlist.id, a.id);
                }}
              />
            </View>
          );
        })}
      </View>

      <RenameDialog
        visible={renaming}
        initial={playlist.name}
        heading="Rename playlist"
        placeholder="Morning boost"
        inputLabel="Playlist name"
        onCancel={() => setRenaming(false)}
        onSave={(name) => {
          rename(playlist.id, name);
          setRenaming(false);
        }}
      />
      <AddItemsSheet
        visible={adding}
        choices={choices}
        onCancel={() => setAdding(false)}
        onAdd={(ids) => {
          addItems(playlist.id, ids);
          setAdding(false);
        }}
      />
    </ScrollView>
  );
}

function IconBtn({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={[styles.iconBtn, disabled && { opacity: 0.3 }]}
    >
      <Ionicons name={icon} size={20} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  body: { padding: space.md + 4, gap: space.md, paddingBottom: space.xl * 2 },
  missing: { flex: 1, backgroundColor: colors.paper, padding: space.lg },
  title: { fontFamily: fonts.heading, fontSize: 30, color: colors.ink },
  meta: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  empty: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.muted, textAlign: 'center', paddingVertical: space.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs + 2,
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: space.sm,
    paddingHorizontal: space.sm,
  },
  num: { width: 18, textAlign: 'center', fontFamily: fonts.bodyBold, fontSize: 13, color: colors.muted },
  play: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: colors.petalDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playOn: { backgroundColor: colors.petalDeep },
  itemTitle: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.ink, paddingLeft: 4 },
  iconBtn: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
});
