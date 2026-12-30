import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '../components/Button';
import { Chips } from '../components/Chips';
import { Emotion, EmotionDraft, LEVELS, useEmotions } from '../features/journal/EmotionsProvider';
import { colors, emotionPalette, fonts, radius, space } from '../theme';

export default function EmotionsScreen() {
  const { emotions, save, remove } = useEmotions();
  /** An emotion's id, 'new', or null when nothing is open. */
  const [editing, setEditing] = useState<string | null>(null);
  const close = () => setEditing(null);
  const unused = emotionPalette.find((c) => !emotions.some((e) => e.color === c)) ?? emotionPalette[0];

  const form = (e?: Emotion) => (
    <EmotionForm
      key={e?.id ?? 'new'}
      initial={e ?? { label: '', color: unused, level: 3 }}
      taken={emotions.filter((o) => o.id !== e?.id).map((o) => o.label.toLowerCase())}
      onSave={async (draft) => {
        await save(draft, e?.id);
        close();
      }}
      onCancel={close}
      onDelete={
        e && emotions.length > 1
          ? async () => {
              await remove(e.id);
              close();
            }
          : undefined
      }
    />
  );

  return (
    <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      <Text style={styles.intro}>
        Choose the emotions you want to track and the color for each. Changing a color also changes it on past days.
      </Text>
      {emotions.map((e) =>
        editing === e.id ? (
          form(e)
        ) : (
          <Pressable
            key={e.id}
            onPress={() => setEditing(e.id)}
            accessibilityRole="button"
            accessibilityLabel={`Edit ${e.label}`}
            style={styles.row}
          >
            <View style={[styles.dot, { backgroundColor: e.color }]} />
            <Text style={styles.name}>{e.label}</Text>
            <Text style={styles.level}>{LEVELS[e.level - 1].text}</Text>
          </Pressable>
        ),
      )}
      {editing === 'new' ? form() : <Button label="Add emotion" icon="add" onPress={() => setEditing('new')} />}
    </ScrollView>
  );
}

function EmotionForm(p: {
  initial: EmotionDraft;
  taken: string[];
  onSave: (d: EmotionDraft) => void;
  onCancel: () => void;
  onDelete?: () => void;
}) {
  const [label, setLabel] = useState(p.initial.label);
  const [color, setColor] = useState(p.initial.color);
  const [level, setLevel] = useState(p.initial.level);
  const name = label.trim();
  const taken = p.taken.includes(name.toLowerCase());

  return (
    <View style={styles.form}>
      <TextInput
        value={label}
        onChangeText={setLabel}
        placeholder="Name, like Hopeful"
        placeholderTextColor={colors.muted}
        accessibilityLabel="Emotion name"
        maxLength={20}
        style={styles.input}
      />
      {taken && <Text style={styles.warn}>You already have an emotion with this name.</Text>}
      <Text style={styles.label}>Color</Text>
      <View style={styles.swatches} accessibilityRole="radiogroup" accessibilityLabel="Color">
        {emotionPalette.map((c, i) => (
          <Pressable
            key={c}
            onPress={() => setColor(c)}
            accessibilityRole="radio"
            accessibilityState={{ selected: c === color, checked: c === color }}
            accessibilityLabel={`Color ${i + 1}`}
            style={[styles.swatch, { backgroundColor: c }, c === color && styles.swatchOn]}
          />
        ))}
      </View>
      <Chips label="Mood level" options={LEVELS} value={level} onChange={setLevel} />
      <Text style={styles.level}>The level sets how tall the bar is on your graph.</Text>
      <Button
        label="Save emotion"
        icon="checkmark"
        kind="primary"
        disabled={!name || taken}
        onPress={() => p.onSave({ label: name, color, level })}
      />
      <Button label="Cancel" onPress={p.onCancel} />
      {p.onDelete && <Button label="Delete emotion" icon="trash-outline" kind="danger" onPress={p.onDelete} />}
    </View>
  );
}

const card = {
  backgroundColor: colors.card,
  borderColor: colors.line,
  borderWidth: 1,
  borderRadius: radius.md,
  padding: space.md,
};
const styles = StyleSheet.create({
  body: { padding: space.md + 4, gap: space.sm + 4, paddingBottom: space.xl * 2 },
  intro: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.muted },
  row: { ...card, flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56 },
  dot: { width: 28, height: 28, borderRadius: 14 },
  name: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 16, color: colors.ink },
  level: { fontFamily: fonts.body, fontSize: 14, color: colors.muted },
  form: { ...card, gap: space.md },
  label: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.ink },
  input: {
    minHeight: 48,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: space.md,
    fontFamily: fonts.body,
    fontSize: 16,
    color: colors.ink,
  },
  warn: { fontFamily: fonts.body, fontSize: 14, color: colors.accent },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  swatch: { width: 44, height: 44, borderRadius: 22, borderWidth: 3, borderColor: 'transparent' },
  swatchOn: { borderColor: colors.ink },
});
