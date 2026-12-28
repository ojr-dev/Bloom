import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Screen } from '../../components/Screen';
import { Segmented } from '../../components/Segmented';
import { SelectionBar, SelectRow, useSelection } from '../../components/Selection';
import { AffirmationRow } from '../../features/affirmations/AffirmationRow';
import { useAffirmations } from '../../features/affirmations/AffirmationsProvider';
import { Recorder } from '../../features/affirmations/Recorder';
import { formatDuration } from '../../features/affirmations/format';
import { RenameDialog } from '../../features/affirmations/RenameDialog';
import type { Affirmation } from '../../features/affirmations/types';
import { usePlayback } from '../../features/affirmations/usePlayback';
import { PlaylistsList } from '../../features/playlists/PlaylistsList';
import { useSession } from '../../features/session/SessionProvider';
import { colors, fonts, space } from '../../theme';

export default function LibraryScreen() {
  const { items, loaded, rename, remove, removeMany } = useAffirmations();
  const sel = useSelection();
  const session = useSession();
  const { playingId, toggle, stop } = usePlayback();
  const [editing, setEditing] = useState<Affirmation | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [view, setView] = useState<'recordings' | 'playlists'>('recordings');

  function confirmDelete(item: Affirmation) {
    Alert.alert('Delete this affirmation?', `"${item.title}" will be removed from your phone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          if (playingId === item.id) stop();
          remove(item.id);
        },
      },
    ]);
  }

  return (
    <Screen title="Library" subtitle="Your affirmations, in your voice">
      <Segmented
        value={view}
        onChange={(v) => {
          stop();
          sel.end();
          setView(v);
        }}
        options={[
          { value: 'recordings', label: 'Recordings' },
          { value: 'playlists', label: 'Playlists' },
        ]}
      />

      {view === 'playlists' ? <PlaylistsList /> : null}

      {view === 'recordings' ? (
        <>
          {sel.active ? (
            <SelectionBar
              count={sel.ids.length}
              total={items.length}
              noun={['affirmation', 'affirmations']}
              note="The recordings are removed from your phone and from any playlists."
              onSelectAll={() => sel.setIds(sel.ids.length === items.length ? [] : items.map((a) => a.id))}
              onCancel={sel.end}
              onDelete={async () => {
                if (playingId && sel.ids.includes(playingId)) stop();
                await removeMany(sel.ids);
                sel.end();
              }}
            />
          ) : (
            <Recorder
              onStart={() => {
                stop();
                session.stop();
              }}
              onSaved={(item) => {
                setIsNew(true);
                setEditing(item);
              }}
            />
          )}

          {!sel.active && items.length > 1 ? (
            <View style={styles.tools}>
              <Button
                label="Select"
                icon="checkmark-done-outline"
                onPress={() => {
                  stop();
                  sel.start();
                }}
              />
            </View>
          ) : null}

          {loaded && items.length === 0 ? (
            <Text style={styles.empty}>No recordings yet. Tap the microphone and say your first affirmation.</Text>
          ) : null}

          <View style={styles.list}>
            {items.map((item) =>
              sel.active ? (
                <SelectRow
                  key={item.id}
                  label={item.title}
                  detail={formatDuration(item.durationMs)}
                  checked={sel.ids.includes(item.id)}
                  onToggle={() => sel.toggle(item.id)}
                />
              ) : (
                <AffirmationRow
                  key={item.id}
                  item={item}
                  playing={playingId === item.id}
                  onPlay={() => toggle(item)}
                  onRename={() => {
                    setIsNew(false);
                    setEditing(item);
                  }}
                  onDelete={() => confirmDelete(item)}
                />
              ),
            )}
          </View>
        </>
      ) : null}

      <RenameDialog
        visible={!!editing}
        initial={editing?.title ?? ''}
        heading={isNew ? 'Saved. Give it a name' : 'Rename affirmation'}
        onCancel={() => setEditing(null)}
        onSave={(title) => {
          if (editing) rename(editing.id, title);
          setEditing(null);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.sm },
  tools: { flexDirection: 'row', justifyContent: 'flex-end', marginBottom: -space.xs },
  empty: {
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
    color: colors.muted,
    textAlign: 'center',
    paddingVertical: space.lg,
  },
});
