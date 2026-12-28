import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { Alert } from 'react-native';
import TabLayout from '../src/app/(tabs)/_layout';
import LibraryScreen from '../src/app/(tabs)/library';
import PlaylistScreen from '../src/app/playlist/[id]';
import { AppProviders } from '../src/features/AppProviders';

// Feature 2: playlists group affirmations in an order you choose.
const fs = () => (globalThis as any).__fs;
const audio = () => (globalThis as any).__audio;

const seed = [
  { id: 'a1', title: 'I am calm', fileName: 'a1.m4a', durationMs: 3000, createdAt: 3 },
  { id: 'a2', title: 'I am capable', fileName: 'a2.m4a', durationMs: 4000, createdAt: 2 },
  { id: 'a3', title: 'I am loved', fileName: 'a3.m4a', durationMs: 5000, createdAt: 1 },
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

const playlistsFile = () => JSON.parse(fs().files.get('file:///doc/playlists.json') ?? '[]');
const order = () => screen.getAllByLabelText(/^(Play|Stop) I am/).map((n) => String(n.props.accessibilityLabel).replace(/^(Play|Stop) /, ''));

async function openLibraryPlaylists() {
  const r = await renderRouter(routes, { initialUrl: '/library' });
  await fireEvent.press(await screen.findByRole('tab', { name: 'Playlists' }));
  return r;
}

async function createPlaylist(name: string) {
  await fireEvent.press(await screen.findByText('New playlist'));
  await fireEvent.changeText(await screen.findByLabelText('Playlist name'), name);
  await fireEvent.press(screen.getByText('Save'));
  await screen.findByRole('header', { name });
}

async function addAll() {
  await fireEvent.press(screen.getByText('Add affirmations'));
  for (const t of ['I am calm', 'I am capable', 'I am loved']) {
    await fireEvent.press(await screen.findByRole('checkbox', { name: t }));
  }
  await fireEvent.press(screen.getByText('Add 3'));
  await waitFor(() => expect(order()).toEqual(['I am calm', 'I am capable', 'I am loved']));
}

beforeEach(() => {
  fs().reset();
  audio().reset();
  jest.clearAllMocks();
  fs().files.set('file:///doc/affirmations.json', JSON.stringify(seed));
  fs().dirs.add('file:///doc/recordings');
  seed.forEach((a) => fs().files.set(`file:///doc/recordings/${a.fileName}`, 'AUDIO'));
});

describe('playlists', () => {
  it('starts empty and creates a playlist, then opens it', async () => {
    const r = await openLibraryPlaylists();
    expect(await screen.findByText(/No playlists yet/)).toBeTruthy();
    await createPlaylist('Morning boost');
    expect(r.getPathname()).toMatch(/^\/playlist\//);
    expect(screen.getByText(/This playlist is empty/)).toBeTruthy();
    expect(playlistsFile()[0].name).toBe('Morning boost');
  });

  it('adds affirmations and shows the count and total time', async () => {
    await openLibraryPlaylists();
    await createPlaylist('Calm');
    await addAll();
    expect(screen.getByText('3 affirmations · 0:12')).toBeTruthy();
    expect(playlistsFile()[0].itemIds).toEqual(['a1', 'a2', 'a3']);
  });

  it('reorders items and keeps the order', async () => {
    await openLibraryPlaylists();
    await createPlaylist('Order');
    await addAll();
    await fireEvent.press(screen.getByLabelText('Move I am calm down'));
    await waitFor(() => expect(order()).toEqual(['I am capable', 'I am calm', 'I am loved']));
    await fireEvent.press(screen.getByLabelText('Move I am loved up'));
    await waitFor(() => expect(order()).toEqual(['I am capable', 'I am loved', 'I am calm']));
    expect(playlistsFile()[0].itemIds).toEqual(['a2', 'a3', 'a1']);
    // first item can't move up, last can't move down
    expect(screen.getByLabelText('Move I am capable up')).toBeDisabled();
    expect(screen.getByLabelText('Move I am calm down')).toBeDisabled();
  });

  it('removes an item from the playlist but keeps the recording', async () => {
    await openLibraryPlaylists();
    await createPlaylist('Trim');
    await addAll();
    await fireEvent.press(screen.getByLabelText('Remove I am capable from playlist'));
    await waitFor(() => expect(order()).toEqual(['I am calm', 'I am loved']));
    const saved = JSON.parse(fs().files.get('file:///doc/affirmations.json'));
    expect(saved.map((a: any) => a.id)).toContain('a2');
  });

  it('plays an item from the playlist', async () => {
    await openLibraryPlaylists();
    await createPlaylist('Listen');
    await addAll();
    await fireEvent.press(screen.getByLabelText('Play I am loved'));
    expect(audio().player.replace).toHaveBeenCalledWith({ uri: 'file:///doc/recordings/a3.m4a' });
    expect(audio().player.play).toHaveBeenCalled();
  });

  it('renames and deletes a playlist', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      buttons?.find((b) => b.style === 'destructive')?.onPress?.();
    });
    const r = await openLibraryPlaylists();
    await createPlaylist('Old');
    await fireEvent.press(screen.getByText('Rename'));
    await fireEvent.changeText(await screen.findByLabelText('Playlist name'), 'New');
    await fireEvent.press(screen.getByText('Save'));
    await screen.findByRole('header', { name: 'New' });
    await fireEvent.press(screen.getByText('Delete'));
    await waitFor(() => expect(r.getPathname()).toBe('/library'));
    expect(playlistsFile()).toEqual([]);
  });

  it('drops deleted recordings from playlists', async () => {
    fs().files.set(
      'file:///doc/playlists.json',
      JSON.stringify([{ id: 'p1', name: 'Mixed', itemIds: ['a1', 'gone', 'a3'], createdAt: 1 }]),
    );
    await renderRouter(routes, { initialUrl: '/playlist/p1' });
    await waitFor(() => expect(order()).toEqual(['I am calm', 'I am loved']));
    await waitFor(() => expect(playlistsFile()[0].itemIds).toEqual(['a1', 'a3']));
  });

  it('keeps playlists and their order after a restart', async () => {
    fs().files.set(
      'file:///doc/playlists.json',
      JSON.stringify([{ id: 'p1', name: 'Saved', itemIds: ['a3', 'a1'], createdAt: 1 }]),
    );
    await openLibraryPlaylists();
    expect(await screen.findByText('2 affirmations · 0:08')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Open playlist Saved'));
    await waitFor(() => expect(order()).toEqual(['I am loved', 'I am calm']));
  });
});

afterEach(async () => {
  await act(async () => {});
});
