import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { Alert } from 'react-native';
import TabLayout from '../src/app/(tabs)/_layout';
import JournalScreen from '../src/app/(tabs)/journal';
import JournalDay from '../src/app/journal/[date]';
import { AppProviders } from '../src/features/AppProviders';
import { addDays, dayKey, dayLabel } from '../src/features/journal/dates';
import { JournalEntry, streak } from '../src/features/journal/JournalProvider';

// Feature 5: gratitude journal and mood check-in.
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
};

const entry = (date: string, extra: Partial<JournalEntry> = {}): JournalEntry => ({
  date,
  mood: 4,
  gratitude: ['Coffee'],
  note: '',
  updatedAt: 1,
  ...extra,
});

beforeEach(() => {
  fs().reset();
  jest.clearAllMocks();
});

describe('dates and streaks', () => {
  it('day keys and labels use local time', () => {
    expect(dayKey(new Date(2031, 0, 5, 23, 59))).toBe('2031-01-05');
    expect(addDays('2031-01-01', -1)).toBe('2030-12-31');
    expect(dayLabel('2031-01-05', '2031-01-05')).toBe('Today');
    expect(dayLabel('2031-01-04', '2031-01-05')).toBe('Yesterday');
    expect(dayLabel('2031-01-01', '2031-01-05')).toBe('Wed, Jan 1');
  });

  it('counts days in a row, and today not being written yet does not break it', () => {
    const t = '2031-01-10';
    const e = (d: string) => entry(d);
    expect(streak({}, t)).toBe(0);
    expect(streak({ '2031-01-09': e('2031-01-09'), '2031-01-08': e('2031-01-08') }, t)).toBe(2);
    expect(streak({ [t]: e(t), '2031-01-09': e('2031-01-09'), '2031-01-07': e('2031-01-07') }, t)).toBe(2);
    expect(streak({ '2031-01-08': e('2031-01-08') }, t)).toBe(0);
    // a note alone doesn't count
    expect(streak({ [t]: entry(t, { mood: null, gratitude: [], note: 'hi' }) }, t)).toBe(0);
  });
});

describe('journal', () => {
  it("writes today's mood and three good things", async () => {
    await renderRouter(routes, { initialUrl: '/journal' });
    expect(await screen.findByText('Write today to start a streak')).toBeTruthy();

    await fireEvent.press(screen.getByRole('radio', { name: 'Mood: Good' }));
    await fireEvent.changeText(screen.getByLabelText('Good thing 1'), '  Morning walk ');
    await fireEvent.changeText(screen.getByLabelText('Good thing 3'), 'Called Mom');
    await fireEvent.changeText(screen.getByLabelText('Note'), 'Calm day');
    await fireEvent.press(screen.getByText('Save entry'));

    expect(await screen.findByText('Saved')).toBeTruthy();
    expect(screen.getByText('1-day streak')).toBeTruthy();
    // blanks are dropped, text is trimmed
    expect(saved()[today]).toMatchObject({ mood: 4, gratitude: ['Morning walk', 'Called Mom'], note: 'Calm day' });
    expect(screen.getByLabelText('Today: Good')).toBeTruthy();
  });

  it('loads what was saved, and editing shows Save changes', async () => {
    fs().files.set('file:///doc/journal.json', JSON.stringify({ [today]: entry(today, { gratitude: ['Sunshine'] }) }));
    await renderRouter(routes, { initialUrl: '/journal' });
    expect((await screen.findByLabelText('Good thing 1')).props.value).toBe('Sunshine');
    expect(screen.getByRole('radio', { name: 'Mood: Good' }).props.accessibilityState.selected).toBe(true);

    await fireEvent.press(screen.getByRole('radio', { name: 'Mood: Great' }));
    await fireEvent.press(screen.getByText('Save changes'));
    await waitFor(() => expect(saved()[today].mood).toBe(5));
  });

  it('tapping the chosen mood again clears it', async () => {
    await renderRouter(routes, { initialUrl: '/journal' });
    const okay = await screen.findByRole('radio', { name: 'Mood: Okay' });
    await fireEvent.press(okay);
    await fireEvent.press(okay);
    await fireEvent.changeText(screen.getByLabelText('Good thing 1'), 'Tea');
    await fireEvent.press(screen.getByText('Save entry'));
    await waitFor(() => expect(saved()[today]).toMatchObject({ mood: null, gratitude: ['Tea'] }));
  });

  it('saving an empty entry removes it', async () => {
    fs().files.set('file:///doc/journal.json', JSON.stringify({ [today]: entry(today, { mood: null }) }));
    await renderRouter(routes, { initialUrl: '/journal' });
    await fireEvent.changeText(await screen.findByLabelText('Good thing 1'), '');
    await fireEvent.press(screen.getByText('Save changes'));
    await waitFor(() => expect(saved()[today]).toBeUndefined());
  });

  it('shows earlier entries and the streak, and opens, edits and deletes a past day', async () => {
    fs().files.set(
      'file:///doc/journal.json',
      JSON.stringify({
        [yesterday]: entry(yesterday, { mood: 2, gratitude: ['Rain sounds'], note: 'Long day' }),
        [addDays(today, -2)]: entry(addDays(today, -2)),
      }),
    );
    await renderRouter(routes, { initialUrl: '/journal' });
    expect(await screen.findByText('2-day streak')).toBeTruthy();
    expect(screen.getByText('Earlier')).toBeTruthy();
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
    expect(await screen.findByText('Write today to start a streak')).toBeTruthy();
  });

  it('a missed day in the week strip can be filled in later', async () => {
    await renderRouter(routes, { initialUrl: '/journal' });
    await fireEvent.press(await screen.findByLabelText(`${dayLabel(yesterday, today)}: no entry`));
    await fireEvent.press(await screen.findByRole('radio', { name: 'Mood: Okay' }));
    await fireEvent.press(screen.getByText('Save entry'));
    await waitFor(() => expect(saved()[yesterday]).toMatchObject({ mood: 3 }));
    expect(await screen.findByText('1-day streak')).toBeTruthy();
  });
});
