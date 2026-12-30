import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Segmented } from '../../components/Segmented';
import { readJson, writeJson } from '../../lib/jsonFile';
import { colors, fonts, radius, space } from '../../theme';
import { blendColors } from './blend';
import { BrushStroke } from './BrushStroke';
import { addDays, dayLabel, shortDate, weekdayLetter } from './dates';
import { DayColors } from './DayColors';
import { useEmotions } from './EmotionsProvider';
import { useJournal } from './JournalProvider';

const HEIGHT = 120;
const DAYS = { week: 7, month: 30 };
type Range = keyof typeof DAYS;
type Look = 'bars' | 'stroke';
const FILE = 'mood-chart.json';

/**
 * Moods over time. Each day's color is its moods blended together. As bars, the height is
 * their average level. As a paint stroke, the days run into each other. Picking a day shows its colors separately.
 */
export function MoodChart({ today, onOpenDay }: { today: string; onOpenDay: (date: string) => void }) {
  const { entries } = useJournal();
  const { find } = useEmotions();
  const [range, setRange] = useState<Range>('week');
  const [end, setEnd] = useState(today);
  const [selected, setSelected] = useState(today);

  const [look, setLook] = useState<Look>('bars');
  useEffect(() => {
    readJson<{ look?: Look }>(FILE, {}).then((s) => s.look === 'stroke' && setLook('stroke'));
  }, []);
  const switchLook = () => {
    const next: Look = look === 'bars' ? 'stroke' : 'bars';
    setLook(next);
    writeJson(FILE, { look: next }).catch(() => {});
  };

  const count = DAYS[range];
  const days = Array.from({ length: count }, (_, i) => addDays(end, i - count + 1));
  const isLatest = end === today;
  const chartDays = days.map((date) => {
    const moods = (entries[date]?.checkIns ?? []).map((c) => find(c.emotionId));
    return {
      date,
      label: `${dayLabel(date, today)}: ${moods.map((m) => m.label).join(', ') || 'no moods'}`,
      color: moods.length ? blendColors(moods.map((m) => m.color)) : null,
      level: moods.reduce((sum, m) => sum + m.level, 0) / (moods.length || 1),
    };
  });

  const show = (nextEnd: string, nextRange: Range = range) => {
    const capped = nextEnd > today ? today : nextEnd;
    setRange(nextRange);
    setEnd(capped);
    if (selected > capped || selected < addDays(capped, 1 - DAYS[nextRange])) setSelected(capped);
  };
  // Moves the selection by a day, and the graph with it when the day is off the edge.
  const step = (n: number) => {
    const day = addDays(selected, n);
    if (day > today) return;
    setSelected(day);
    if (day < days[0]) setEnd(addDays(end, -count));
    else if (day > end) setEnd(addDays(end, count) > today ? today : addDays(end, count));
  };

  const checkIns = entries[selected]?.checkIns ?? [];

  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <View style={{ flex: 1 }}>
          <Segmented<Range>
            options={[
              { value: 'week', label: 'Week' },
              { value: 'month', label: 'Month' },
            ]}
            value={range}
            onChange={(r) => show(end, r)}
          />
        </View>
        <Pressable
          onPress={switchLook}
          accessibilityRole="button"
          accessibilityLabel={look === 'bars' ? 'Show as a paint stroke' : 'Show as bars'}
          style={styles.look}
        >
          <Ionicons name={look === 'bars' ? 'brush-outline' : 'bar-chart-outline'} size={22} color={colors.accent} />
        </Pressable>
      </View>
      <View style={styles.nav}>
        <Arrow back label={`Earlier ${range}`} onPress={() => show(addDays(end, -count))} />
        <Text style={styles.navText}>
          {shortDate(days[0])} to {shortDate(end)}
        </Text>
        <Arrow label={`Later ${range}`} disabled={isLatest} onPress={() => show(addDays(end, count))} />
      </View>

      {look === 'stroke' ? (
        <BrushStroke days={chartDays} selected={selected} onSelect={setSelected} showLetters={range === 'week'} />
      ) : (
        <View style={[styles.chart, { gap: range === 'week' ? space.sm : 2 }]}>
          {chartDays.map((d) => (
            <Pressable
              key={d.date}
              onPress={() => setSelected(d.date)}
              accessibilityRole="button"
              accessibilityState={{ selected: d.date === selected }}
              accessibilityLabel={d.label}
              style={styles.day}
            >
              <View style={[styles.track, d.date === selected && styles.trackOn]}>
                {d.color ? (
                  <View
                    testID={`blend-${d.date}`}
                    style={[styles.bar, { height: `${d.level * 20}%`, backgroundColor: d.color }]}
                  />
                ) : (
                  <View style={styles.none} />
                )}
              </View>
              {range === 'week' && (
                <Text style={[styles.dayText, d.date === selected && styles.dayTextOn]}>{weekdayLetter(d.date)}</Text>
              )}
            </Pressable>
          ))}
        </View>
      )}

      <View style={styles.nav}>
        <Arrow back label="Previous day" onPress={() => step(-1)} />
        <Text style={styles.navText} accessibilityLiveRegion="polite">
          {dayLabel(selected, today)}
        </Text>
        <Arrow label="Next day" disabled={selected === today} onPress={() => step(1)} />
      </View>
      {checkIns.length ? (
        <DayColors checkIns={checkIns} />
      ) : (
        <Text style={styles.empty}>No moods logged this day.</Text>
      )}
      {selected !== today && <Button label="Open this day" onPress={() => onOpenDay(selected)} />}
    </View>
  );
}

function Arrow(p: { label: string; onPress: () => void; back?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      onPress={p.onPress}
      disabled={p.disabled}
      accessibilityRole="button"
      accessibilityLabel={p.label}
      accessibilityState={{ disabled: !!p.disabled }}
      style={[styles.arrow, p.disabled && { opacity: 0.3 }]}
    >
      <Ionicons name={p.back ? 'chevron-back' : 'chevron-forward'} size={20} color={colors.ink} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space.md,
    gap: space.sm,
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  look: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  navText: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.ink },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  chart: { flexDirection: 'row' },
  day: { flex: 1, alignItems: 'center', gap: space.xs },
  track: { height: HEIGHT, width: '100%', justifyContent: 'flex-end', borderRadius: radius.sm / 2 },
  trackOn: { backgroundColor: colors.line },
  bar: { width: '100%', borderRadius: radius.sm / 2 },
  none: { width: '100%', height: 3, backgroundColor: colors.line },
  dayText: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  dayTextOn: { fontFamily: fonts.bodyBold, color: colors.ink },
  empty: { fontFamily: fonts.body, fontSize: 14, color: colors.muted, textAlign: 'center' },
});
