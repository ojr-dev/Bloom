import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { Alert, StyleSheet } from 'react-native';
import TabLayout from '../src/app/(tabs)/_layout';
import JournalScreen from '../src/app/(tabs)/journal';
import EmotionsScreen from '../src/app/emotions';
import JournalDay from '../src/app/journal/[date]';
import { AppProviders } from '../src/features/AppProviders';
import { addDays, clockTime, dayKey, dayLabel } from '../src/features/journal/dates';
import { blendColors } from '../src/features/journal/blend';
import { DEFAULT_EMOTIONS } from '../src/features/journal/EmotionsProvider';
import { JournalEntry } from '../src/features/journal/JournalProvider';
import { colors, emotionPalette, moodColors } from '../src/theme';

// Feature 5: gratitude journal and mood colors.
const fs = () => (globalThis as any).__fs;
const saved = (): Record<string, JournalEntry> => JSON.parse(fs().files.get('file:///doc/journal.json') ?? '{}');
const today = dayKey();
const yesterday = addDays(today, -1);

function RootLayout() {
  return (
    <AppProviders>
      <Stack />
    </AppProviders>
  );
}
const routes = {
  _layout: RootLayout,
  '(tabs)/_layout': TabLayout,
  '(tabs)/journal': JournalScreen,
  'journal/[date]': JournalDay,
  emotions: EmotionsScreen,
};

const entry = (date: string, extra: Partial<JournalEntry> = {}): JournalEntry => ({
  date,
  checkIns: [{ id: `c-${date}`, emotionId: 'calm', at: null }],
  gratitude: ['Coffee'],
  note: '',
  updatedAt: 1,
  ...extra,
});

const colorOf = (id: string) => DEFAULT_EMOTIONS.find((e) => e.id === id)!.color;
const bg = (el: { props: any }) => StyleSheet.flatten(el.props.style).backgroundColor;

beforeEach(() => {
  fs().reset();
  jest.clearAllMocks();
});

describe('dates and colors', () => {
  it('day keys and labels use local time', () => {
    expect(dayKey(new Date(2031, 0, 5, 23, 59))).toBe('2031-01-05');
    expect(addDays('2031-01-01', -1)).toBe('2030-12-31');
    expect(dayLabel('2031-01-05', '2031-01-05')).toBe('Today');
    expect(dayLabel('2031-01-04', '2031-01-05')).toBe('Yesterday');
    expect(dayLabel('2031-01-01', '2031-01-05')).toBe('Wed, Jan 1');
    expect(clockTime(new Date(2031, 0, 5, 0, 5).getTime())).toBe('12:05 AM');
    expect(clockTime(new Date(2031, 0, 5, 13, 30).getTime())).toBe('1:30 PM');
  });

  it('blends colors, and a repeated mood pulls the blend toward it', () => {
    expect(blendColors(['#F2C14E'])).toBe('#F2C14E');
    expect(blendColors(['#000000', '#FFFFFF'])).toBe('#636363');
    expect(blendColors(['#FFFF00', '#0000FF'])).toBe(blendColors(['#0000FF', '#FFFF00']));
    const red = (hex: string) => parseInt(hex.slice(1, 3), 16);
    expect(red(blendColors(['#FF0000', '#FF0000', '#0000FF']))).toBeGreaterThan(
      red(blendColors(['#FF0000', '#0000FF'])),
    );
  });
});

describe('moods', () => {
  it('logs several moods in a day, saved right away with the time, and blends them on the graph', async () => {
    await renderRouter(routes, { initialUrl: '/journal' });
    await fireEvent.press(await screen.findByLabelText('Log Happy'));
    await fireEvent.press(screen.getByLabelText('Log Sad'));
    await waitFor(() => expect(saved()[today].checkIns.map((c) => c.emotionId)).toEqual(['happy', 'sad']));
    expect(saved()[today].checkIns.every((c) => typeof c.at === 'number')).toBe(true);

    expect(screen.getByLabelText('Today: Happy, Sad')).toBeTruthy();
    expect(bg(screen.getByTestId(`blend-${today}`))).toBe(blendColors([colorOf('happy'), colorOf('sad')]));
    // the selected day shows them separately
    expect(screen.getAllByTestId('day-color').map(bg)).toEqual([colorOf('happy'), colorOf('sad')]);
    expect(screen.queryByText(/streak/i)).toBeNull();
  });

  it('removes one mood, and the day goes away when nothing is left', async () => {
    await renderRouter(routes, { initialUrl: '/journal' });
    await fireEvent.press(await screen.findByLabelText('Log Angry'));
    await fireEvent.press(await screen.findByLabelText(/^Remove Angry/));
    await waitFor(() => expect(saved()[today]).toBeUndefined());
    expect(screen.getByLabelText('Today: no moods')).toBeTruthy();
  });

  it('keeps old entries: a single mood from the first version still shows', async () => {
    const { checkIns, ...old } = entry(yesterday);
    fs().files.set('file:///doc/journal.json', JSON.stringify({ [yesterday]: { ...old, mood: 5 } }));
    await renderRouter(routes, { initialUrl: '/journal' });
    await fireEvent.press(await screen.findByLabelText('Yesterday: Great'));
    expect(screen.getAllByTestId('day-color').map(bg)).toEqual([moodColors[4]]);
    expect(screen.getByText('1. Coffee')).toBeTruthy();
  });

  it('shows a month, pages back in time, and steps day by day', async () => {
    const old = addDays(today, -31);
    fs().files.set('file:///doc/journal.json', JSON.stringify({ [old]: entry(old) }));
    await renderRouter(routes, { initialUrl: '/journal' });
    await fireEvent.press(await screen.findByRole('tab', { name: 'Month' }));
    expect(screen.queryByTestId(`blend-${old}`)).toBeNull();
    await fireEvent.press(screen.getByLabelText('Earlier month'));
    expect(screen.getByTestId(`blend-${old}`)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Previous day'));
    expect(screen.getAllByTestId('day-color').map(bg)).toEqual([colorOf('calm')]);
  });

  it('shows the same days as a paint stroke, oldest to newest, and remembers the choice', async () => {
    fs().files.set(
      'file:///doc/journal.json',
      JSON.stringify({ [yesterday]: entry(yesterday), [addDays(today, -6)]: entry(addDays(today, -6), { checkIns: [{ id: 'a', emotionId: 'sad', at: null }, { id: 'b', emotionId: 'happy', at: null }] }) }),
    );
    const view = await renderRouter(routes, { initialUrl: '/journal' });
    await fireEvent.press(await screen.findByLabelText('Show as a paint stroke'));
    const paint = screen.getAllByTestId('paint').map(bg);
    const first = paint.indexOf(blendColors([colorOf('sad'), colorOf('happy')]));
    const later = paint.indexOf(colorOf('calm'));
    expect(first).toBeGreaterThanOrEqual(0);
    expect(later).toBeGreaterThan(first);
    // nothing logged today: the stroke fades out, but the brush still holds the newest color
    expect(paint).toContain(colors.line);
    expect(bg(screen.getByTestId('brush-tip'))).toBe(colorOf('calm'));

    await fireEvent.press(screen.getByLabelText('Yesterday: Calm'));
    expect(screen.getAllByTestId('day-color').map(bg)).toEqual([colorOf('calm')]);

    await act(async () => view.unmount());
    await renderRouter(routes, { initialUrl: '/journal' });
    expect(await screen.findByLabelText('Show as bars')).toBeTruthy();
  });

  it('a missed day can be filled in later, without a made-up time', async () => {
    await renderRouter(routes, { initialUrl: '/journal' });
    await fireEvent.press(await screen.findByLabelText('Yesterday: no moods'));
    await fireEvent.press(screen.getByText('Open this day'));
    await fireEvent.press(await screen.findByLabelText('Log Okay'));
    await waitFor(() => expect(saved()[yesterday].checkIns).toMatchObject([{ emotionId: 'okay', at: null }]));
  });

  it('past midnight, moods go to the new day but unsaved writing stays with its own day', async () => {
    jest.useFakeTimers({ now: new Date(2031, 0, 5, 23, 59, 50) });
    try {
      await renderRouter(routes, { initialUrl: '/journal' });
      await fireEvent.changeText(await screen.findByLabelText('Good thing 1'), 'Late walk');
      await act(async () => {
        jest.advanceTimersByTime(60_000);
      });
      await fireEvent.press(screen.getByLabelText('Log Calm'));
      await fireEvent.press(screen.getByText('Save entry'));
      await waitFor(() => expect(saved()['2031-01-05'].gratitude).toEqual(['Late walk']));
      expect(saved()['2031-01-06'].checkIns).toHaveLength(1);
      expect(saved()['2031-01-05'].checkIns).toHaveLength(0);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('emotions and colors', () => {
  const emotions = () => JSON.parse(fs().files.get('file:///doc/emotions.json'));

  it('changes the color and level of an emotion, and past days follow', async () => {
    fs().files.set('file:///doc/journal.json', JSON.stringify({ [today]: entry(today) }));
    await renderRouter(routes, { initialUrl: '/journal' });
    await fireEvent.press(await screen.findByLabelText('Edit emotions and colors'));
    await fireEvent.press(await screen.findByLabelText('Edit Calm'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Color 14' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Mood level: Great' }));
    await fireEvent.press(screen.getByText('Save emotion'));
    await waitFor(() =>
      expect(emotions().find((e: any) => e.id === 'calm')).toMatchObject({ color: emotionPalette[13], level: 5 }),
    );
    await act(async () => router.back());
    expect(bg(await screen.findByTestId(`blend-${today}`))).toBe(emotionPalette[13]);
  });

  it('adds an emotion, and refuses a blank or repeated name', async () => {
    await renderRouter(routes, { initialUrl: '/emotions' });
    await fireEvent.press(await screen.findByText('Add emotion'));
    const saveButton = () => screen.getByRole('button', { name: 'Save emotion' });
    expect(saveButton()).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Emotion name'), ' happy ');
    expect(saveButton()).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Emotion name'), 'Hopeful');
    await fireEvent.press(saveButton());
    expect(await screen.findByLabelText('Edit Hopeful')).toBeTruthy();
    expect(emotions()).toHaveLength(DEFAULT_EMOTIONS.length + 1);
  });

  it('deleting an emotion hides it from the picker but keeps past days', async () => {
    fs().files.set('file:///doc/journal.json', JSON.stringify({ [today]: entry(today) }));
    await renderRouter(routes, { initialUrl: '/journal' });
    await fireEvent.press(await screen.findByLabelText('Edit emotions and colors'));
    await fireEvent.press(await screen.findByLabelText('Edit Calm'));
    await fireEvent.press(screen.getByText('Delete emotion'));
    await waitFor(() => expect(screen.queryByLabelText('Edit Calm')).toBeNull());
    await act(async () => router.back());
    expect(await screen.findByLabelText('Today: Calm')).toBeTruthy();
    expect(screen.queryByLabelText('Log Calm')).toBeNull();
  });
});

describe('journal', () => {
  it('opens and logs a mood without React reporting any errors', async () => {
    const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await renderRouter(routes, { initialUrl: '/journal' });
      await fireEvent.press(await screen.findByLabelText('Log Happy'));
      await waitFor(() => expect(saved()[today].checkIns).toHaveLength(1));
      expect(errors.mock.calls).toEqual([]);
    } finally {
      errors.mockRestore();
    }
  });

  it('writes three good things and a note, and keeps the moods', async () => {
    await renderRouter(routes, { initialUrl: '/journal' });
    await fireEvent.press(await screen.findByLabelText('Log Happy'));
    await fireEvent.changeText(screen.getByLabelText('Good thing 1'), '  Morning walk ');
    await fireEvent.changeText(screen.getByLabelText('Good thing 3'), 'Called Mom');
    await fireEvent.changeText(screen.getByLabelText('Note'), 'Calm day');
    await fireEvent.press(screen.getByText('Save entry'));
    expect(await screen.findByText('Saved')).toBeTruthy();
    // blanks are dropped, text is trimmed
    expect(saved()[today]).toMatchObject({ gratitude: ['Morning walk', 'Called Mom'], note: 'Calm day' });
    expect(saved()[today].checkIns).toHaveLength(1);
  });

  it('saving an empty entry removes it', async () => {
    fs().files.set('file:///doc/journal.json', JSON.stringify({ [today]: entry(today, { checkIns: [] }) }));
    await renderRouter(routes, { initialUrl: '/journal' });
    expect((await screen.findByLabelText('Good thing 1')).props.value).toBe('Coffee');
    await fireEvent.changeText(screen.getByLabelText('Good thing 1'), '');
    await fireEvent.press(screen.getByText('Save changes'));
    await waitFor(() => expect(saved()[today]).toBeUndefined());
  });

  it('shows earlier entries, and opens, edits and deletes a past day', async () => {
    fs().files.set(
      'file:///doc/journal.json',
      JSON.stringify({
        [yesterday]: entry(yesterday, { gratitude: ['Rain sounds'], note: 'Long day' }),
        [addDays(today, -2)]: entry(addDays(today, -2)),
      }),
    );
    await renderRouter(routes, { initialUrl: '/journal' });
    expect(await screen.findByText('Earlier')).toBeTruthy();
    expect(screen.getByText('1. Rain sounds')).toBeTruthy();
    expect(screen.getByText('Long day')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Open Yesterday'));
    await fireEvent.changeText(await screen.findByLabelText('Good thing 2'), 'Warm soup');
    await fireEvent.press(screen.getByText('Save changes'));
    await waitFor(() => expect(saved()[yesterday].gratitude).toEqual(['Rain sounds', 'Warm soup']));
    expect(await screen.findByText('2. Warm soup')).toBeTruthy();

    const alertSpy = jest.spyOn(Alert, 'alert');
    await fireEvent.press(screen.getByLabelText('Open Yesterday'));
    await fireEvent.press(await screen.findByText('Delete entry'));
    await act(async () => {
      await alertSpy.mock.calls[0][2]!.find((b) => b.text === 'Delete')!.onPress!();
    });
    await waitFor(() => expect(saved()[yesterday]).toBeUndefined());
    expect(await screen.findByLabelText('Yesterday: no moods')).toBeTruthy();
  });
});
