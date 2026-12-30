import { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NowPlayingBar } from '../features/session/NowPlayingBar';
import { colors, fonts, radius, space } from '../theme';

type Props = {
  title: string;
  subtitle?: string;
  children?: ReactNode;
};

// Page wrapper used by every tab: paper background, safe area, big title.
export function Screen({ title, subtitle, children }: Props) {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <NowPlayingBar />
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

// Placeholder card for features that are not built yet.
export function ComingSoon({ feature, text }: { feature: string; text: string }) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardLabel}>{feature}</Text>
      <Text style={styles.cardText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  body: { padding: space.md + 4, gap: space.md },
  title: { fontFamily: fonts.heading, fontSize: 32, color: colors.ink },
  subtitle: { fontFamily: fonts.body, fontSize: 15, color: colors.muted, marginTop: -space.sm },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space.md,
    gap: space.xs,
  },
  cardLabel: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accent },
  cardText: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.ink },
});
