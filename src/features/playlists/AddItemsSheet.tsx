import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { colors, fonts, radius, space } from '../../theme';
import { formatDuration } from '../affirmations/format';
import type { Affirmation } from '../affirmations/types';

type Props = {
  visible: boolean;
  choices: Affirmation[];
  onAdd: (ids: string[]) => void;
  onCancel: () => void;
};

export function AddItemsSheet({ visible, choices, onAdd, onCancel }: Props) {
  const [picked, setPicked] = useState<string[]>([]);
  useEffect(() => {
    if (visible) setPicked([]);
  }, [visible]);

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.heading}>Add affirmations</Text>
          {choices.length === 0 ? (
            <Text style={styles.empty}>Every recording is already in this playlist. Record more in the Library.</Text>
          ) : (
            <ScrollView style={{ maxHeight: 380 }} contentContainerStyle={{ gap: space.sm }}>
              {choices.map((a) => {
                const on = picked.includes(a.id);
                return (
                  <Pressable
                    key={a.id}
                    onPress={() => toggle(a.id)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={a.title}
                    style={[styles.row, on && styles.rowOn]}
                  >
                    <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={colors.petalDeep} />
                    <Text style={styles.title} numberOfLines={2}>
                      {a.title}
                    </Text>
                    <Text style={styles.meta}>{formatDuration(a.durationMs)}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}
          <View style={styles.actions}>
            <Button label="Cancel" onPress={onCancel} />
            <Button
              label={picked.length ? `Add ${picked.length}` : 'Add'}
              kind="primary"
              disabled={!picked.length}
              onPress={() => onAdd(picked)}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(59,47,42,0.35)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: space.lg - 4,
    paddingBottom: space.xl,
    gap: space.md,
  },
  heading: { fontFamily: fonts.heading, fontSize: 22, color: colors.ink },
  empty: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.muted },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm + 2,
    minHeight: 52,
    paddingHorizontal: space.sm + 4,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.line,
  },
  rowOn: { borderColor: colors.petalDeep, backgroundColor: colors.paper },
  title: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.ink },
  meta: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: space.sm },
});
