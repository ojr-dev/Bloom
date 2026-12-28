import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, space } from '../theme';
import { Button } from './Button';

/** Tracks which items are picked while a list is in Select mode. */
export function useSelection() {
  const [active, setActive] = useState(false);
  const [ids, setIds] = useState<string[]>([]);
  const toggle = useCallback(
    (id: string) => setIds((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id])),
    [],
  );
  const start = useCallback(() => {
    setIds([]);
    setActive(true);
  }, []);
  const end = useCallback(() => {
    setIds([]);
    setActive(false);
  }, []);
  return { active, ids, toggle, start, end, setIds };
}

type BarProps = {
  count: number;
  total: number;
  noun: [string, string]; // singular, plural
  onSelectAll: () => void;
  onCancel: () => void;
  onDelete: () => void;
  note?: string;
};

/** Shown at the top of a list in Select mode. Delete asks once for the whole group. */
export function SelectionBar({ count, total, noun, onSelectAll, onCancel, onDelete, note }: BarProps) {
  const all = count === total && total > 0;
  function confirm() {
    const what = `${count} ${count === 1 ? noun[0] : noun[1]}`;
    Alert.alert(`Delete ${what}?`, note ?? 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: onDelete },
    ]);
  }
  return (
    <View style={styles.bar}>
      <View style={styles.top}>
        <Text style={styles.count} accessibilityLiveRegion="polite">
          {count} selected
        </Text>
        <View style={styles.fixed}>
          <Button label={all ? 'Clear' : 'Select all'} onPress={onSelectAll} />
        </View>
        <Button label="Cancel" onPress={onCancel} />
      </View>
      {/* Delete gets its own full-width row so it never moves as the count changes. */}
      <Button
        label={count ? `Delete ${count}` : 'Delete'}
        icon="trash-outline"
        kind="primary"
        disabled={!count}
        onPress={confirm}
      />
    </View>
  );
}

/** A checkbox row used in Select mode. */
export function SelectRow({
  label,
  detail,
  checked,
  onToggle,
}: {
  label: string;
  detail?: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={`Select ${label}`}
      style={[styles.row, checked && styles.rowOn]}
    >
      <Ionicons name={checked ? 'checkmark-circle' : 'ellipse-outline'} size={26} color={colors.petalDeep} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.label} numberOfLines={2}>
          {label}
        </Text>
        {detail ? <Text style={styles.detail}>{detail}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    gap: space.sm,
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space.sm + 4,
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  count: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 15, color: colors.ink },
  fixed: { width: 116 },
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
  rowOn: { borderColor: colors.petalDeep, backgroundColor: colors.paper },
  label: { fontFamily: fonts.bodyMedium, fontSize: 16, color: colors.ink },
  detail: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
});
