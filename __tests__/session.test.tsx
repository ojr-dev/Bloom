import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import TabLayout from '../src/app/(tabs)/_layout';
import GardenScreen from '../src/app/(tabs)/garden';
import LibraryScreen from '../src/app/(tabs)/library';
import PlaylistScreen from '../src/app/playlist/[id]';
import SessionScreen from '../src/app/session';
import { AppProviders } from '../src/features/AppProviders';
import { buildSources } from '../src/features/session/buildSources';

// Feature 3: loop a playlist for a set time, with pauses, fade-out, and screen-off playback.
const fs = () => (globalThis as any).__fs;
const audio = () => (globalThis as any).__audio;
const lastPlaylist = () => audio().playlists[audio().playlists.length - 1];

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
  '(tabs)/library': LibraryScreen,
  '(tabs)/garden': GardenScreen,
  'playlist/[id]': PlaylistScreen,
  session: SessionScreen,
};

async function tick(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

async function startFromPlaylist(minutes: string, gap: string) {
  const r = await renderRouter(routes, { initialUrl: '/playlist/p1' });
  await fireEvent.press(await screen.findByText('Start loop session'));
  await fireEvent.press(await screen.findByRole('radio', { name: `Length: ${minutes}` }));
  await fireEvent.press(screen.getByRole('radio', { name: `Pause between: ${gap}` }));
  await fireEvent.press(screen.getByText('Start session'));
  await screen.findByText('Pause');
  return r;
}

beforeEach(() => {
  jest.useFakeTimers();
  fs().reset();
  audio().reset();
  jest.clearAllMocks();
  fs().files.set('file:///doc/affirmations.json', JSON.stringify(seed));
  fs().files.set(
    'file:///doc/playlists.json',
    JSON.stringify([
      { id: 'p1', name: 'Morning', itemIds: ['a1', 'a2'], createdAt: 1 },
      { id: 'p2', name: 'Empty', itemIds: [], createdAt: 2 },
    ]),
  );
});
afterEach(() => {
  jest.useRealTimers();
});

describe('buildSources', () => {
  const tracks = [
    { id: 'a', title: 'A', uri: 'file:///a' },
    { id: 'b', title: 'B', uri: 'file:///b' },
  ];
  it('puts a pause after each affirmation', () => {
    const { sources, owners } = buildSources(tracks, 2);
    expect(sources).toHaveLength(4);
    expect(sources[0]).toEqual({ uri: 'file:///a' });
    expect(sources[2]).toEqual({ uri: 'file:///b' });
    expect(owners).toEqual([0, 0, 1, 1]);
  });
  it('has no pauses when none is chosen', () => {
    const { sources } = buildSources(tracks, 0);
    expect(sources).toEqual([{ uri: 'file:///a' }, { uri: 'file:///b' }]);
  });
});

describe('loop session', () => {
  it('starts the native looping playlist with screen-off playback turned on', async () => {
    await startFromPlaylist('5 min', '2 sec');
    const pl = lastPlaylist();
    expect(pl.loop).toBe('all');
    expect(pl.sources).toHaveLength(4);
    expect(pl.sources[0]).toEqual({ uri: 'file:///doc/recordings/a1.m4a' });
    expect(pl.sources[2]).toEqual({ uri: 'file:///doc/recordings/a2.m4a' });
    // lock screen controls must be on before play, or Android stops audio after ~3 minutes
    expect(pl.calls.slice(0, 2)).toEqual(['lockscreen', 'play']);
    const { setAudioModeAsync } = require('expo-audio');
    expect(setAudioModeAsync).toHaveBeenCalledWith(
      expect.objectContaining({ shouldPlayInBackground: true, interruptionMode: 'doNotMix' }),
    );
    expect(screen.getByLabelText('5:00 left')).toBeTruthy();
    expect(screen.getByText('Now: I am calm')).toBeTruthy();
  });

  it('counts down and shows the current affirmation', async () => {
    await startFromPlaylist('5 min', '2 sec');
    const pl = lastPlaylist();
    await tick(60_000);
    expect(screen.getByLabelText('4:00 left')).toBeTruthy();
    pl.currentIndex = 2; // second affirmation
    await tick(500);
    expect(screen.getByText('Now: I am capable')).toBeTruthy();
    pl.currentIndex = 3; // the pause after it still shows that affirmation
    await tick(500);
    expect(screen.getByText('Now: I am capable')).toBeTruthy();
    expect(pl.volume).toBe(1); // no fade-out any more
  });

  it('when time is up during a pause, it ends right away', async () => {
    await startFromPlaylist('1 min', '2 sec');
    const pl = lastPlaylist();
    pl.currentIndex = 1; // a pause
    await tick(60_500);
    expect(await screen.findByText('Session complete')).toBeTruthy();
    expect(pl.calls).toEqual(expect.arrayContaining(['pause', 'clearLockscreen', 'destroy']));
  });

  it('when time is up mid-affirmation, it lets the affirmation finish first', async () => {
    await startFromPlaylist('1 min', '2 sec');
    const pl = lastPlaylist();
    pl.currentIndex = 2; // an affirmation is playing
    await tick(60_500);
    expect(screen.getByText('Finishing this affirmation…')).toBeTruthy();
    expect(screen.queryByText('Pause')).toBeNull();
    expect(pl.destroy).not.toHaveBeenCalled();
    await tick(3000); // still saying it
    expect(pl.destroy).not.toHaveBeenCalled();
    pl.currentIndex = 3; // done, the player moved on
    await tick(200);
    expect(await screen.findByText('Session complete')).toBeTruthy();
    expect(pl.destroy).toHaveBeenCalled();
  });

  it('with no pauses, it ends as the next affirmation would start, silencing it', async () => {
    await startFromPlaylist('1 min', 'None');
    const pl = lastPlaylist();
    pl.currentIndex = 0;
    await tick(60_500);
    expect(screen.getByText('Finishing this affirmation…')).toBeTruthy();
    pl.currentIndex = 1;
    await tick(200);
    expect(pl.volume).toBe(0);
    expect(await screen.findByText('Session complete')).toBeTruthy();
  });

  it('never runs more than 2 minutes over', async () => {
    await startFromPlaylist('1 min', 'None');
    const pl = lastPlaylist();
    await tick(60_500);
    await tick(119_000);
    expect(pl.destroy).not.toHaveBeenCalled();
    await tick(2000);
    expect(await screen.findByText('Session complete')).toBeTruthy();
  });

  it('offers 1 and 2 minute sessions', async () => {
    await renderRouter(routes, { initialUrl: '/playlist/p1' });
    await fireEvent.press(await screen.findByText('Start loop session'));
    expect(await screen.findByRole('radio', { name: 'Length: 1 min' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Length: 2 min' })).toBeTruthy();
  });

  it('dev skip jumps to the last 15 seconds, also while paused', async () => {
    await startFromPlaylist('30 min', 'None');
    await fireEvent.press(screen.getByText('Skip to last 15s'));
    expect(screen.getByLabelText('0:15 left')).toBeTruthy();
    await tick(5000);
    expect(screen.getByLabelText('0:10 left')).toBeTruthy();
    // skipping again with less than 15 seconds left changes nothing
    await fireEvent.press(screen.getByText('Skip to last 15s'));
    expect(screen.getByLabelText('0:10 left')).toBeTruthy();
  });

  it('dev skip works while paused', async () => {
    await startFromPlaylist('10 min', 'None');
    await fireEvent.press(screen.getByText('Pause'));
    await fireEvent.press(screen.getByText('Skip to last 15s'));
    expect(screen.getByLabelText('0:15 left')).toBeTruthy();
    await fireEvent.press(screen.getByText('Resume'));
    await tick(5000);
    expect(screen.getByLabelText('0:10 left')).toBeTruthy();
  });

  it('pausing freezes the time left', async () => {
    await startFromPlaylist('10 min', 'None');
    const pl = lastPlaylist();
    expect(pl.sources).toHaveLength(2);
    await tick(60_000);
    await fireEvent.press(screen.getByText('Pause'));
    expect(pl.pause).toHaveBeenCalled();
    await tick(5 * 60_000);
    expect(screen.getByLabelText('9:00 left')).toBeTruthy();
    expect(screen.getByText('Paused')).toBeTruthy();
    await fireEvent.press(screen.getByText('Resume'));
    await tick(60_000);
    expect(screen.getByLabelText('8:00 left')).toBeTruthy();
  });

  it('stop ends the session early', async () => {
    await startFromPlaylist('15 min', '5 sec');
    const pl = lastPlaylist();
    await fireEvent.press(screen.getByText('Stop'));
    expect(pl.destroy).toHaveBeenCalled();
    expect(await screen.findByText('Start session')).toBeTruthy();
  });

  it('shows a now-playing bar on the tabs that leads back to the session', async () => {
    const r = await startFromPlaylist('5 min', 'None');
    await act(async () => router.navigate('/garden'));
    const bar = await screen.findByLabelText(/Playing: Morning, 5:00 left/);
    await fireEvent.press(bar);
    await waitFor(() => expect(r.getPathname()).toBe('/session'));
    expect(await screen.findByText('Pause')).toBeTruthy();
  });

  it('remembers the last length and pause', async () => {
    await startFromPlaylist('30 min', '5 sec');
    expect(JSON.parse(fs().files.get('file:///doc/session-settings.json'))).toEqual({ minutes: 30, gap: 5 });
  });

  it('cannot start an empty playlist', async () => {
    await renderRouter(routes, { initialUrl: '/playlist/p2' });
    expect(await screen.findByRole('button', { name: 'Start loop session' })).toBeDisabled();
  });

  it('in Expo Go, skips lock screen controls and says to keep the screen on', async () => {
    const runtime = require('../src/lib/runtime');
    runtime.isExpoGo.mockReturnValue(true);
    try {
      await startFromPlaylist('5 min', 'None');
      const pl = lastPlaylist();
      expect(pl.setActiveForLockScreen).not.toHaveBeenCalled();
      expect(pl.play).toHaveBeenCalled();
      expect(screen.getByText(/Keep the screen on while testing in Expo Go/)).toBeTruthy();
      await fireEvent.press(screen.getByText('Stop'));
      expect(pl.clearLockScreenControls).not.toHaveBeenCalled();
      expect(pl.destroy).toHaveBeenCalled();
    } finally {
      runtime.isExpoGo.mockReturnValue(false);
    }
  });

  it('recording a new affirmation ends a running session', async () => {
    const r = await startFromPlaylist('5 min', 'None');
    const pl = lastPlaylist();
    await act(async () => router.navigate('/library'));
    await fireEvent.press(await screen.findByLabelText('Record an affirmation'));
    await waitFor(() => expect(pl.destroy).toHaveBeenCalled());
  });
});
