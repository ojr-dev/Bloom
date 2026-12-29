import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { Alert, Platform, TurboModuleRegistry } from 'react-native';
import TabLayout from '../src/app/(tabs)/_layout';
import AlarmsScreen from '../src/app/(tabs)/alarms';
import LibraryScreen from '../src/app/(tabs)/library';
import AlarmEditor from '../src/app/alarm/[id]';
import { AppProviders } from '../src/features/AppProviders';
import { daysLabel, EVERY_DAY, formatTime, nextOccurrence, timeUntil, WEEKDAYS } from '../src/features/alarms/schedule';

// Feature 4: wake-up alarms that play a playlist.
const fs = () => (globalThis as any).__fs;
const alarm = () => (globalThis as any).__alarm;
const lastSync = () => alarm().synced[alarm().synced.length - 1] as any[];
const savedAlarms = () => JSON.parse(fs().files.get('file:///doc/alarms.json') ?? '[]');

const seed = [
  { id: 'a1', title: 'I am calm', fileName: 'a1.m4a', durationMs: 3000, createdAt: 2 },
  { id: 'a2', title: 'I am capable', fileName: 'a2.m4a', durationMs: 4000, createdAt: 1 },
];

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
  '(tabs)/alarms': AlarmsScreen,
  '(tabs)/library': LibraryScreen,
  'alarm/[id]': AlarmEditor,
};

beforeEach(() => {
  fs().reset();
  alarm().reset();
  jest.clearAllMocks();
  fs().files.set('file:///doc/affirmations.json', JSON.stringify(seed));
  fs().files.set(
    'file:///doc/playlists.json',
    JSON.stringify([
      { id: 'p1', name: 'Morning', itemIds: ['a2', 'a1'], createdAt: 1 },
      { id: 'p2', name: 'Empty', itemIds: [], createdAt: 2 },
    ]),
  );
});

describe('schedule maths', () => {
  // Wednesday 1 Jan 2031, 08:00 local time
  const wed8am = new Date(2031, 0, 1, 8, 0);

  it('rings later today when the time has not passed', () => {
    const next = nextOccurrence(9, 30, 0, wed8am);
    expect([next.getDate(), next.getHours(), next.getMinutes()]).toEqual([1, 9, 30]);
  });
  it('rings tomorrow when the time has passed', () => {
    expect(nextOccurrence(7, 0, 0, wed8am).getDate()).toBe(2);
  });
  it('skips to the next chosen day', () => {
    // Weekdays only, at 7:00, asked on Friday after 7 → Monday
    const fri = new Date(2031, 0, 3, 8, 0);
    const next = nextOccurrence(7, 0, WEEKDAYS, fri);
    expect(next.getDay()).toBe(1);
    expect(next.getDate()).toBe(6);
  });
  it('the same minute counts as passed', () => {
    expect(nextOccurrence(8, 0, EVERY_DAY, wed8am).getDate()).toBe(2);
  });
  it('labels', () => {
    expect(formatTime(0, 5)).toEqual({ time: '12:05', ampm: 'AM' });
    expect(formatTime(13, 0)).toEqual({ time: '1:00', ampm: 'PM' });
    expect(daysLabel(WEEKDAYS)).toBe('Weekdays');
    expect(daysLabel(0)).toBe('Once');
    expect(daysLabel(0b0000011)).toBe('Mon, Sun');
    expect(timeUntil(new Date(wed8am.getTime() + (7 * 60 + 12) * 60_000), wed8am)).toBe('Rings in 7 h 12 min');
  });
});

describe('alarms', () => {
  it('creates an alarm and schedules the playlist recordings in order', async () => {
    await renderRouter(routes, { initialUrl: '/alarms' });
    await fireEvent.press(await screen.findByText('New alarm'));
    await screen.findByText('Save alarm');

    // 7:00 by default; move it to 6:30 and pick every day
    await fireEvent.press(screen.getByText('−1 h'));
    for (let i = 0; i < 6; i++) await fireEvent.press(screen.getByText('+5 min'));
    await fireEvent.press(screen.getByText('Every day'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Snooze: 10 min' }));
    await fireEvent.press(screen.getByText('Save alarm'));

    expect(await screen.findByText('Every day · Morning')).toBeTruthy();
    const [saved] = savedAlarms();
    expect(saved).toMatchObject({ hour: 6, minute: 30, days: EVERY_DAY, playlistId: 'p1', enabled: true, snoozeMinutes: 10 });

    await waitFor(() => expect(lastSync()).toHaveLength(1));
    expect(lastSync()[0]).toMatchObject({
      id: saved.id,
      hour: 6,
      minute: 30,
      label: 'Morning',
      enabled: true,
      files: ['file:///doc/recordings/a2.m4a', 'file:///doc/recordings/a1.m4a'],
    });
  });

  it('toggles off and back on', async () => {
    fs().files.set(
      'file:///doc/alarms.json',
      JSON.stringify([{ id: 'x', hour: 7, minute: 0, days: WEEKDAYS, playlistId: 'p1', enabled: true, snoozeMinutes: 9, createdAt: 1 }]),
    );
    await renderRouter(routes, { initialUrl: '/alarms' });
    const sw = await screen.findByLabelText('Alarm 7:00 AM on');
    await fireEvent(sw, 'valueChange', false);
    await waitFor(() => expect(lastSync()[0].enabled).toBe(false));
    expect(screen.getByText('Off')).toBeTruthy();
    await fireEvent(sw, 'valueChange', true);
    await waitFor(() => expect(lastSync()[0].enabled).toBe(true));
  });

  it('edits and deletes', async () => {
    fs().files.set(
      'file:///doc/alarms.json',
      JSON.stringify([{ id: 'x', hour: 7, minute: 0, days: WEEKDAYS, playlistId: 'p1', enabled: true, snoozeMinutes: 9, createdAt: 1 }]),
    );
    await renderRouter(routes, { initialUrl: '/alarms' });
    await fireEvent.press(await screen.findByLabelText('Edit alarm 7:00 AM'));
    await fireEvent.press(await screen.findByLabelText('Monday'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Playlist: Empty' }));
    await fireEvent.press(screen.getByText('Save changes'));
    expect(await screen.findByText('Tue, Wed, Thu, Fri · Empty (empty): phone alarm sound')).toBeTruthy();
    await waitFor(() => expect(lastSync()[0]).toMatchObject({ label: 'Empty', files: [] }));

    const alertSpy = jest.spyOn(Alert, 'alert');
    await fireEvent.press(screen.getByLabelText('Edit alarm 7:00 AM'));
    await fireEvent.press(await screen.findByText('Delete alarm'));
    const buttons = alertSpy.mock.calls[0][2]!;
    await act(async () => {
      await buttons.find((b) => b.text === 'Delete')!.onPress!();
    });
    await waitFor(() => expect(lastSync()).toEqual([]));
    expect(savedAlarms()).toEqual([]);
  });

  it('follows playlist changes: deleted recordings drop out of the alarm', async () => {
    fs().files.set(
      'file:///doc/alarms.json',
      JSON.stringify([{ id: 'x', hour: 7, minute: 0, days: 0, playlistId: 'p1', enabled: true, snoozeMinutes: 9, createdAt: 1 }]),
    );
    fs().files.set('file:///doc/affirmations.json', JSON.stringify([seed[0]]));
    await renderRouter(routes, { initialUrl: '/alarms' });
    await waitFor(() => expect(lastSync()[0].files).toEqual(['file:///doc/recordings/a1.m4a']));
  });

  it('switches off one-time alarms that rang while Bloom was closed', async () => {
    fs().files.set(
      'file:///doc/alarms.json',
      JSON.stringify([{ id: 'x', hour: 7, minute: 0, days: 0, playlistId: 'p1', enabled: true, snoozeMinutes: 9, createdAt: 1 }]),
    );
    alarm().autoDisabled = ['x'];
    await renderRouter(routes, { initialUrl: '/alarms' });
    expect(await screen.findByText('Off')).toBeTruthy();
    expect(savedAlarms()[0].enabled).toBe(false);
  });

  it('dev buttons move the time by single minutes, or to 2 minutes from now', async () => {
    await renderRouter(routes, { initialUrl: '/alarm/new' });
    await fireEvent.press(await screen.findByText('+1 min'));
    await fireEvent.press(screen.getByText('+1 min'));
    await fireEvent.press(screen.getByText('−1 min'));
    expect(screen.getByLabelText('Time 7:01 AM')).toBeTruthy();
    await fireEvent.press(screen.getByText('−1 min'));
    await fireEvent.press(screen.getByText('−1 min'));
    expect(screen.getByLabelText('Time 6:59 AM')).toBeTruthy();

    await fireEvent.press(screen.getByText('2 min from now'));
    const t = new Date(Date.now() + 2 * 60_000);
    const { time, ampm } = formatTime(t.getHours(), t.getMinutes());
    expect(screen.getByLabelText(`Time ${time} ${ampm}`)).toBeTruthy();
  });

  it('test button rings once in 10 seconds without saving', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert');
    await renderRouter(routes, { initialUrl: '/alarm/new' });
    await fireEvent.press(await screen.findByText('Test (rings in 10 s)'));
    expect(alarm().tests).toHaveLength(1);
    expect(alarm().tests[0]).toMatchObject({ seconds: 10, alarm: { label: 'Morning', enabled: true } });
    expect(alertSpy).toHaveBeenCalledWith('Ringing in 10 seconds', expect.any(String));
    expect(savedAlarms()).toEqual([]);
  });

  it('asks for missing permissions one at a time', async () => {
    alarm().perms = { notifications: true, exactAlarms: false, fullScreen: false };
    await renderRouter(routes, { initialUrl: '/alarms' });
    expect(await screen.findByText('Let Bloom wake you up')).toBeTruthy();
    expect(screen.queryByText('Allow full-screen alarms')).toBeNull();
    await fireEvent.press(screen.getByText('Allow alarms at exact times'));
    const { BloomAlarm } = jest.requireMock('../modules/bloom-alarm');
    expect(BloomAlarm.openExactAlarmSettings).toHaveBeenCalled();
  });

  it('hides the permissions card when everything is allowed', async () => {
    await renderRouter(routes, { initialUrl: '/alarms' });
    await screen.findByText('New alarm');
    expect(screen.queryByText('Let Bloom wake you up')).toBeNull();
  });

  it('explains that alarms need the Bloom build in Expo Go', async () => {
    alarm().available = false;
    await renderRouter(routes, { initialUrl: '/alarms' });
    expect(await screen.findByText(/only ring in the Bloom app build/)).toBeTruthy();
    await fireEvent.press(screen.getByText('New alarm'));
    await screen.findByText('Save alarm');
    expect(screen.queryByText('Test (rings in 10 s)')).toBeNull();
  });

  it('uses the Android clock picker on Android', async () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', { get: () => 'android', configurable: true });
    const spy = jest.spyOn(TurboModuleRegistry, 'get').mockImplementation(((name: string) => (name === 'RNCDatePicker' ? {} : null)) as any);
    jest.requireMock('@react-native-community/datetimepicker');
    try {
      (globalThis as any).__picker.next = new Date(2031, 0, 1, 5, 45);
      await renderRouter(routes, { initialUrl: '/alarm/new' });
      await fireEvent.press(await screen.findByLabelText('Time 7:00 AM. Change'));
      expect(await screen.findByLabelText('Time 5:45 AM. Change')).toBeTruthy();
    } finally {
      Object.defineProperty(Platform, 'OS', { get: () => original, configurable: true });
      (globalThis as any).__picker.next = null;
      spy.mockRestore();
    }
  });

  it('does not crash on an Android build without the clock picker: shows plus/minus buttons', async () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', { get: () => 'android', configurable: true });
    const spy = jest.spyOn(TurboModuleRegistry, 'get').mockImplementation((() => null) as any);
    try {
      await renderRouter(routes, { initialUrl: '/alarm/new' });
      await fireEvent.press(await screen.findByText('+5 min'));
      expect(screen.getByLabelText('Time 7:05 AM')).toBeTruthy();
    } finally {
      Object.defineProperty(Platform, 'OS', { get: () => original, configurable: true });
      spy.mockRestore();
    }
  });
});
