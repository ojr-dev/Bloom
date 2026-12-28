import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, fonts, radius, space } from '../../theme';

type Props = {
  visible: boolean;
  initial: string;
  heading?: string;
  placeholder?: string;
  inputLabel?: string;
  onSave: (title: string) => void;
  onCancel: () => void;
};

export function RenameDialog({
  visible,
  initial,
  heading = 'Name this affirmation',
  placeholder = 'I am calm and capable',
  inputLabel = 'Affirmation name',
  onSave,
  onCancel,
}: Props) {
  const [text, setText] = useState(initial);
  useEffect(() => {
    if (visible) setText(initial);
  }, [visible, initial]);

  const canSave = text.trim().length > 0;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.heading}>{heading}</Text>
          <TextInput
            value={text}
            onChangeText={setText}
            autoFocus
            selectTextOnFocus
            maxLength={80}
            placeholder={placeholder}
            placeholderTextColor={colors.muted}
            style={styles.input}
            accessibilityLabel={inputLabel}
            returnKeyType="done"
            onSubmitEditing={() => canSave && onSave(text)}
          />
          <View style={styles.actions}>
            <Pressable onPress={onCancel} accessibilityRole="button" style={styles.btn}>
              <Text style={styles.btnText}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={() => onSave(text)}
              disabled={!canSave}
              accessibilityRole="button"
              style={[styles.btn, styles.primary, !canSave && { opacity: 0.5 }]}
            >
              <Text style={[styles.btnText, { color: colors.card }]}>Save</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(59,47,42,0.35)', justifyContent: 'center', padding: space.lg },
  sheet: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.lg - 4, gap: space.md },
  heading: { fontFamily: fonts.heading, fontSize: 22, color: colors.ink },
  input: {
    fontFamily: fonts.body,
    fontSize: 16,
    color: colors.ink,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: space.md,
    minHeight: 48,
    backgroundColor: colors.paper,
  },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: space.sm },
  btn: { minHeight: 44, paddingHorizontal: space.md + 2, borderRadius: radius.pill, justifyContent: 'center' },
  primary: { backgroundColor: colors.ink },
  btnText: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.ink },
});
