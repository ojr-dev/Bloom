import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '../../components/Button';
import { colors, fonts, moodColors, radius, space } from '../../theme';
import { EntryDraft, Mood, MOODS, useJournal } from './JournalProvider';

const PROMPTS = ['Something good today…', 'Another good thing…', 'One more…'];

/** Mood check-in plus three good things for one day. Mount it with key={date} so it resets per day. */
export function EntryEditor({ date, onSaved }: { date: string; onSaved?: () => void }) {
  const { entries, save } = useJournal();
  const saved = entries[date];
  const initial: EntryDraft = {
    mood: saved?.mood ?? null,
    gratitude: [0, 1, 2].map((i) => saved?.gratitude[i] ?? ''),
    note: saved?.note ?? '',
  };
  const [draft, setDraft] = useState<EntryDraft>(initial);
  const [justSaved, setJustSaved] = useState(false);

  const change = (patch: Partial<EntryDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setJustSaved(false);
  };
  const setLine = (i: number, text: string) => change({ gratitude: draft.gratitude.map((g, j) => (j === i ? text : g)) });

  const onSave = async () => {
    await save(date, draft);
    setJustSaved(true);
    onSaved?.();
  };

  return (
    <View style={{ gap: space.lg }}>
      <View style={{ gap: space.sm }}>
        <Text style={styles.label}>How are you feeling?</Text>
        <View style={styles.moodRow} accessibilityRole="radiogroup" accessibilityLabel="Mood">
          {MOODS.map((m) => {
            const on = draft.mood === m.value;
            return (
              <Pressable
                key={m.value}
                onPress={() => change({ mood: on ? null : (m.value as Mood) })}
                accessibilityRole="radio"
                accessibilityState={{ selected: on, checked: on }}
                accessibilityLabel={`Mood: ${m.label}`}
                style={styles.mood}
              >
                <View
                  style={[
                    styles.moodDot,
                    { backgroundColor: moodColors[m.value - 1] },
                    on ? styles.moodDotOn : draft.mood !== null && styles.moodDotDim,
                  ]}
                />
                <Text style={[styles.moodText, on && styles.moodTextOn]}>{m.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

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
        label={justSaved ? 'Saved' : saved ? 'Save changes' : 'Save entry'}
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
  moodRow: { flexDirection: 'row', justifyContent: 'space-between' },
  mood: { alignItems: 'center', gap: space.xs, minWidth: 56, paddingVertical: space.xs },
  moodDot: { width: 40, height: 40, borderRadius: 20, borderWidth: 3, borderColor: 'transparent' },
  moodDotOn: { borderColor: colors.ink, transform: [{ scale: 1.1 }] },
  moodDotDim: { opacity: 0.45 },
  moodText: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  moodTextOn: { fontFamily: fonts.bodyBold, color: colors.ink },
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
