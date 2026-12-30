import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, space } from '../../theme';
import { clockTime } from './dates';
import { useEmotions } from './EmotionsProvider';
import { CheckIn } from './JournalProvider';

const HEIGHT = 80;

/** One day's moods side by side, each in its own color, in the order they were logged. */
export function DayColors({ checkIns }: { checkIns: CheckIn[] }) {
  const { find } = useEmotions();
  if (!checkIns.length) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {checkIns.map((c) => {
        const e = find(c.emotionId);
        return (
          <View key={c.id} style={styles.col} accessible accessibilityLabel={`Felt ${e.label}${c.at ? ` at ${clockTime(c.at)}` : ''}`}>
            <View style={styles.track}>
              <View
                testID="day-color"
                style={[styles.bar, { height: (HEIGHT * e.level) / 5, backgroundColor: e.color }]}
              />
            </View>
            <Text style={styles.name} numberOfLines={1}>
              {e.label}
            </Text>
            <Text style={styles.time}>{c.at ? clockTime(c.at) : ' '}</Text>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: space.sm },
  col: { width: 64, alignItems: 'center' },
  track: { height: HEIGHT, justifyContent: 'flex-end' },
  bar: { width: 44, borderRadius: radius.sm / 2 },
  name: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.ink, marginTop: space.xs },
  time: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
});
