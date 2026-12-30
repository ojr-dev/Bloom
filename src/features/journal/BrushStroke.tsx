import { useMemo } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, space } from '../../theme';
import { mixColors } from './blend';
import { weekdayLetter } from './dates';

// The picture is a stencil (made by scripts/make-brush-stencil.py): the stroke and the brush tip are
// see-through, so the colors behind it look like paint. These match the script's sizes.
const PICTURE = { width: 1320, height: 520 };
const STROKE = { start: 20, end: 1070 };
const SLICES = 210;
// The last few slices lie under the bristles, so they ease into the color on the brush.
const UNDER_BRUSH = 12;

export type ChartDay = { date: string; label: string; color: string | null };

/** Colors along the stroke: each day's own color in the middle of its stretch, easing into the next. */
function paint(days: ChartDay[], wet: string): string[] {
  const at = (i: number) => days[Math.min(days.length - 1, Math.max(0, i))].color ?? colors.line;
  const perDay = SLICES / days.length;
  return Array.from({ length: SLICES }, (_, i) => {
    const pos = (i - Math.floor(perDay / 2)) / perDay;
    const day = Math.floor(pos);
    const t = pos - day;
    const color = mixColors(at(day), at(day + 1), t * t * (3 - 2 * t));
    return mixColors(color, wet, (i - (SLICES - 1 - UNDER_BRUSH)) / UNDER_BRUSH);
  });
}

/** The days as one stroke of paint, oldest on the left, with the brush at the newest day. */
export function BrushStroke(p: {
  days: ChartDay[];
  selected: string;
  onSelect: (date: string) => void;
  showLetters: boolean;
}) {
  // The brush holds the latest color, even when the newest days have no moods.
  const wet = [...p.days].reverse().find((d) => d.color)?.color ?? colors.line;
  const slices = useMemo(() => paint(p.days, wet), [p.days, wet]);

  return (
    <View>
      <View style={styles.picture}>
        <View style={[styles.paint, styles.row]}>
          <View style={{ flex: STROKE.start, backgroundColor: slices[0] }} />
          <View style={[styles.row, { flex: STROKE.end - STROKE.start }]}>
            {slices.map((c, i) => (
              <View key={i} testID="paint" style={[styles.slice, { backgroundColor: c }]} />
            ))}
          </View>
          <View testID="brush-tip" style={{ flex: PICTURE.width - STROKE.end, backgroundColor: wet }} />
        </View>
        <Image
          source={require('../../../assets/images/brush-stroke.png')}
          style={styles.fill}
          resizeMode="stretch"
          accessible={false}
        />
      </View>
      {/* One tall tap area per day, over its part of the stroke. */}
      <View style={[styles.fill, styles.row]}>
        <View style={{ flex: STROKE.start }} />
        <View style={[styles.row, { flex: STROKE.end - STROKE.start }]}>
          {p.days.map((d) => {
            const on = d.date === p.selected;
            return (
              <Pressable
                key={d.date}
                onPress={() => p.onSelect(d.date)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={d.label}
                style={styles.day}
              >
                {p.showLetters && <Text style={[styles.letter, on && styles.letterOn]}>{weekdayLetter(d.date)}</Text>}
                <View style={[styles.mark, on && styles.markOn]} />
              </Pressable>
            );
          })}
        </View>
        <View style={{ flex: PICTURE.width - STROKE.end }} />
      </View>
      <View style={{ height: p.showLetters ? 28 : space.sm }} />
    </View>
  );
}

const styles = StyleSheet.create({
  picture: { width: '100%', aspectRatio: PICTURE.width / PICTURE.height, overflow: 'hidden' },
  fill: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  // Slightly smaller than the picture, so no color shows past its edges.
  paint: { position: 'absolute', top: 3, bottom: 3, left: 1.5, right: 1.5 },
  // Each slice runs a little under the next, so no gaps show between them.
  slice: { flex: 1, marginRight: -1 },
  row: { flexDirection: 'row' },
  day: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 2 },
  letter: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  letterOn: { fontFamily: fonts.bodyBold, color: colors.ink },
  mark: { width: 6, height: 6, borderRadius: 3 },
  markOn: { backgroundColor: colors.ink },
});
