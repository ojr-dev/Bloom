import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '../../components/Button';
import { colors, fonts, radius, space } from '../../theme';
import { EntryDraft, useJournal } from './JournalProvider';

const PROMPTS = ['Something good today…', 'Another good thing…', 'One more…'];

/** Three good things and a note for one day. Mount it with key={date} so it resets per day. */
export function EntryEditor({
  date,
  onSaved,
  onDirtyChange,
}: {
  date: string;
  onSaved?: () => void;
  /** Tells the screen whether there is text here that isn't saved yet. */
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const { entries, save } = useJournal();
  const saved = entries[date];
  const initial: EntryDraft = {
    gratitude: [0, 1, 2].map((i) => saved?.gratitude[i] ?? ''),
    note: saved?.note ?? '',
  };
  const [draft, setDraft] = useState<EntryDraft>(initial);
  const [justSaved, setJustSaved] = useState(false);

  const change = (patch: Partial<EntryDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setJustSaved(false);
    onDirtyChange?.(true);
  };
  const setLine = (i: number, text: string) => change({ gratitude: draft.gratitude.map((g, j) => (j === i ? text : g)) });

  const onSave = async () => {
    await save(date, draft);
    setJustSaved(true);
    onDirtyChange?.(false);
    onSaved?.();
  };

  return (
    <View style={{ gap: space.lg }}>
      <View style={{ gap: space.sm }}>
        <Text style={styles.label}>Three good things</Text>
        {PROMPTS.map((placeholder, i) => (
          <View key={i} style={styles.lineRow}>
            <Text style={styles.num}>{i + 1}</Text>
            <TextInput
              value={draft.gratitude[i]}
              onChangeText={(t) => setLine(i, t)}
              placeholder={placeholder}
              placeholderTextColor={colors.muted}
              accessibilityLabel={`Good thing ${i + 1}`}
              style={styles.input}
              maxLength={200}
            />
          </View>
        ))}
      </View>

      <View style={{ gap: space.sm }}>
        <Text style={styles.label}>Anything else? (optional)</Text>
        <TextInput
          value={draft.note}
          onChangeText={(t) => change({ note: t })}
          placeholder="A few words about your day"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Note"
          style={[styles.input, styles.note]}
          multiline
          maxLength={2000}
        />
      </View>

      <Button
        label={justSaved ? 'Saved' : saved && (saved.gratitude.length > 0 || saved.note) ? 'Save changes' : 'Save entry'}
        icon={justSaved ? 'checkmark-circle' : 'checkmark'}
        kind="primary"
        onPress={onSave}
        disabled={justSaved}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.ink },
  lineRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  num: { fontFamily: fonts.heading, fontSize: 18, color: colors.petalDeep, width: 18, textAlign: 'center' },
  input: {
    flex: 1,
    minHeight: 48,
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    fontFamily: fonts.body,
    fontSize: 16,
    color: colors.ink,
  },
  note: { minHeight: 96, textAlignVertical: 'top' },
});
