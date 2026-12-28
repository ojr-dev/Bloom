import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { Alert } from 'react-native';
import TabLayout from '../src/app/(tabs)/_layout';
import LibraryScreen from '../src/app/(tabs)/library';
import PlaylistScreen from '../src/app/playlist/[id]';
import { AppProviders } from '../src/features/AppProviders';

// Quality of life: delete several recordings or playlists at once.
const fs = () => (globalThis as any).__fs;
const audio = () => (globalThis as any).__audio;

const seed = [
  { id: 'a1', title: 'I am calm', fileName: 'a1.m4a', durationMs: 3000, createdAt: 3 },
  { id: 'a2', title: 'I am capable', fileName: 'a2.m4a', durationMs: 4000, createdAt: 2 },
  { id: 'a3', title: 'I am loved', fileName: 'a3.m4a', durationMs: 5000, createdAt: 1 },
];
const lists = [
  { id: 'p1', name: 'Morning', itemIds: ['a1', 'a2', 'a3'], createdAt: 1 },
  { id: 'p2', name: 'Night', itemIds: ['a3'], createdAt: 2 },
  { id: 'p3', name: 'Focus', itemIds: [], createdAt: 3 },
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
  'playlist/[id]': PlaylistScreen,
};
const json = (name: string) => JSON.parse(fs().files.get(`file:///doc/${name}`) ?? '[]');

let alertSpy: jest.SpyInstance;
beforeEach(() => {
  fs().reset();
  audio().reset();
  jest.clearAllMocks();
  fs().files.set('file:///doc/affirmations.json', JSON.stringify(seed));
  fs().files.set('file:///doc/playlists.json', JSON.stringify(lists));
  fs().dirs.add('file:///doc/recordings');
  seed.forEach((a) => fs().files.set(`file:///doc/recordings/${a.fileName}`, 'AUDIO'));
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
    buttons?.find((b) => b.style === 'destructive')?.onPress?.();
  });
});

describe('deleting several recordings', () => {
  it('deletes the picked recordings, their files, and their playlist entries', async () => {
    await renderRouter(routes, { initialUrl: '/library' });
    await fireEvent.press(await screen.findByText('Select'));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Select I am calm' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Select I am loved' }));
    expect(screen.getByText('2 selected')).toBeTruthy();
    await fireEvent.press(screen.getByText('Delete 2'));

    expect(alertSpy.mock.calls[0][0]).toBe('Delete 2 affirmations?');
    await waitFor(() => expect(screen.getByText('I am capable')).toBeTruthy());
    expect(screen.queryByText('I am calm')).toBeNull();
    expect(screen.queryByText('I am loved')).toBeNull();
    expect(screen.queryByText('2 selected')).toBeNull(); // back to normal mode

    expect(json('affirmations.json').map((a: any) => a.id)).toEqual(['a2']);
    expect(fs().files.has('file:///doc/recordings/a1.m4a')).toBe(false);
    expect(fs().files.has('file:///doc/recordings/a2.m4a')).toBe(true);
    await waitFor(() => expect(json('playlists.json').find((p: any) => p.id === 'p1').itemIds).toEqual(['a2']));
  });

  it('select all, then cancel, deletes nothing', async () => {
    await renderRouter(routes, { initialUrl: '/library' });
    await fireEvent.press(await screen.findByText('Select'));
    await fireEvent.press(screen.getByText('Select all'));
    expect(screen.getByText('3 selected')).toBeTruthy();
    await fireEvent.press(screen.getByText('Clear'));
    expect(screen.getByText('0 selected')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled();
    await fireEvent.press(screen.getByText('Cancel'));
    expect(await screen.findByLabelText('Record an affirmation')).toBeTruthy();
    expect(json('affirmations.json')).toHaveLength(3);
  });

  it('can delete everything at once', async () => {
    await renderRouter(routes, { initialUrl: '/library' });
    await fireEvent.press(await screen.findByText('Select'));
    await fireEvent.press(screen.getByText('Select all'));
    await fireEvent.press(screen.getByText('Delete 3'));
    expect(await screen.findByText(/No recordings yet/)).toBeTruthy();
    expect([...fs().files.keys()].filter((k: string) => k.includes('/recordings/'))).toHaveLength(0);
  });
});

describe('deleting several playlists', () => {
  it('deletes the picked playlists and keeps the recordings', async () => {
    await renderRouter(routes, { initialUrl: '/library' });
    await fireEvent.press(await screen.findByRole('tab', { name: 'Playlists' }));
    await fireEvent.press(await screen.findByText('Select'));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Select Morning' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Select Focus' }));
    await fireEvent.press(screen.getByText('Delete 2'));

    expect(alertSpy.mock.calls[0][0]).toBe('Delete 2 playlists?');
    await waitFor(() => expect(screen.getByLabelText('Open playlist Night')).toBeTruthy());
    expect(screen.queryByLabelText('Open playlist Morning')).toBeNull();
    expect(json('playlists.json').map((p: any) => p.id)).toEqual(['p2']);
    expect(json('affirmations.json')).toHaveLength(3);
  });

  it('does not open a playlist while selecting', async () => {
    const r = await renderRouter(routes, { initialUrl: '/library' });
    await fireEvent.press(await screen.findByRole('tab', { name: 'Playlists' }));
    await fireEvent.press(await screen.findByText('Select'));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Select Night' }));
    expect(r.getPathname()).toBe('/library');
    expect(screen.getByText('1 selected')).toBeTruthy();
  });
});
