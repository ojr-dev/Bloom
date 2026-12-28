import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { colors, fonts, radius, space } from '../../theme';
import { useAffirmations } from '../affirmations/AffirmationsProvider';
import { formatDuration } from '../affirmations/format';
import { RenameDialog } from '../affirmations/RenameDialog';
import { usePlaylists } from './PlaylistsProvider';

export function PlaylistsList() {
  const { playlists, loaded, create } = usePlaylists();
  const { items } = useAffirmations();
  const [naming, setNaming] = useState(false);
  const byId = new Map(items.map((a) => [a.id, a]));

  return (
    <View style={styles.wrap}>
      <Button label="New playlist" icon="add" kind="primary" onPress={() => setNaming(true)} />

      {loaded && playlists.length === 0 ? (
        <Text style={styles.empty}>No playlists yet. Make one for mornings, calm, or confidence.</Text>
      ) : null}

      {playlists.map((p) => {
        const total = p.itemIds.reduce((ms, id) => ms + (byId.get(id)?.durationMs ?? 0), 0);
        const count = p.itemIds.length;
        return (
          <Pressable
            key={p.id}
            onPress={() => router.push({ pathname: '/playlist/[id]', params: { id: p.id } })}
            accessibilityRole="button"
            accessibilityLabel={`Open playlist ${p.name}`}
            style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}
          >
            <View style={styles.icon}>
              <Ionicons name="list" size={22} color={colors.petalDeep} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.name} numberOfLines={1}>
                {p.name}
              </Text>
              <Text style={styles.meta}>
                {count} {count === 1 ? 'affirmation' : 'affirmations'} · {formatDuration(total)}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.muted} />
          </Pressable>
        );
      })}

      <RenameDialog
        visible={naming}
        initial=""
        heading="New playlist"
        placeholder="Morning boost"
        inputLabel="Playlist name"
        onCancel={() => setNaming(false)}
        onSave={async (name) => {
          setNaming(false);
          const p = await create(name);
          router.push({ pathname: '/playlist/[id]', params: { id: p.id } });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  empty: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.muted, textAlign: 'center', paddingVertical: space.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm + 4,
    minHeight: 64,
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.ink },
  meta: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
});
