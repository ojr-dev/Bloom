import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import LibraryScreen from '../src/app/(tabs)/library';
import { AffirmationsProvider } from '../src/features/affirmations/AffirmationsProvider';

// Feature 1: record, play, rename, delete, and keep recordings after the app restarts.
const fs = () => (globalThis as any).__fs;
const audio = () => (globalThis as any).__audio;

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
function renderLibrary() {
  return render(
    <SafeAreaProvider initialMetrics={metrics}>
      <AffirmationsProvider>
        <LibraryScreen />
      </AffirmationsProvider>
    </SafeAreaProvider>,
  );
}

async function recordOne(ms = 3000) {
  await fireEvent.press(screen.getByLabelText('Record an affirmation'));
  await screen.findByLabelText('Stop recording');
  await act(async () => audio().setDuration(ms));
  await fireEvent.press(screen.getByLabelText('Stop recording'));
}

async function recordAndName(name: string) {
  await recordOne();
  await screen.findByText('Saved. Give it a name');
  await fireEvent.changeText(screen.getByLabelText('Affirmation name'), name);
  await fireEvent.press(screen.getByText('Save'));
  await screen.findByText(name);
}

beforeEach(() => {
  fs().reset();
  audio().reset();
  jest.clearAllMocks();
});

describe('library', () => {
  it('shows a friendly empty state', async () => {
    await renderLibrary();
    expect(await screen.findByText(/No recordings yet/)).toBeTruthy();
  });

  it('records, saves into app storage, and asks for a name', async () => {
    await renderLibrary();
    await recordAndName('I am enough');
    expect(screen.getByText('0:03')).toBeTruthy();
    const stored = [...fs().files.keys()];
    expect(stored.some((k: string) => k.startsWith('file:///doc/recordings/'))).toBe(true);
    expect(stored.some((k: string) => k.startsWith('file:///cache/'))).toBe(false);
    expect(fs().files.get('file:///doc/affirmations.json')).toContain('I am enough');
  });

  it('plays a recording and can stop it', async () => {
    await renderLibrary();
    await recordAndName('I am calm');
    await fireEvent.press(screen.getByLabelText('Play I am calm'));
    expect(audio().player.replace).toHaveBeenCalledWith({ uri: expect.stringContaining('file:///doc/recordings/') });
    expect(audio().player.play).toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText('Stop I am calm'));
    expect(audio().player.pause).toHaveBeenCalled();
  });

  it('renames a recording', async () => {
    await renderLibrary();
    await recordAndName('Old name');
    await fireEvent.press(screen.getByLabelText('Rename Old name'));
    await fireEvent.changeText(await screen.findByLabelText('Affirmation name'), 'New name');
    await fireEvent.press(screen.getByText('Save'));
    expect(await screen.findByText('New name')).toBeTruthy();
    expect(screen.queryByText('Old name')).toBeNull();
  });

  it('deletes a recording and its audio file after confirming', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      buttons?.find((b) => b.style === 'destructive')?.onPress?.();
    });
    await renderLibrary();
    await recordAndName('Delete me');
    await fireEvent.press(screen.getByLabelText('Delete Delete me'));
    await waitFor(() => expect(screen.queryByText('Delete me')).toBeNull());
    const audioFiles = [...fs().files.keys()].filter((k: string) => k.includes('/recordings/'));
    expect(audioFiles).toHaveLength(0);
  });

  it('keeps recordings after the app restarts', async () => {
    const first = await renderLibrary();
    await recordAndName('Still here');
    await first.unmount();
    await renderLibrary();
    expect(await screen.findByText('Still here')).toBeTruthy();
  });

  it('ignores recordings that are too short', async () => {
    await renderLibrary();
    await recordOne(200);
    expect(await screen.findByText(/too short/)).toBeTruthy();
    expect(screen.queryByText('Saved. Give it a name')).toBeNull();
  });

  it('needs at least 2 seconds to save', async () => {
    await renderLibrary();
    await recordOne(1900);
    expect(await screen.findByText(/at least 2 seconds/)).toBeTruthy();
    await recordOne(2000);
    expect(await screen.findByText('Saved. Give it a name')).toBeTruthy();
  });

  it('handles a very quick record-then-stop without starting twice', async () => {
    audio().stateLag = true;
    await renderLibrary();
    await fireEvent.press(screen.getByLabelText('Record an affirmation'));
    await fireEvent.press(await screen.findByLabelText('Stop recording'));
    expect(await screen.findByText(/too short/)).toBeTruthy();
    expect(audio().recorder.prepareToRecordAsync).toHaveBeenCalledTimes(1);
    expect(audio().recorder.stop).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Saved. Give it a name')).toBeNull();
    // and the next recording still works
    audio().stateLag = false;
    await recordAndName('After quick tap');
  });

  it('explains when the microphone is not allowed', async () => {
    audio().micGranted = false;
    await renderLibrary();
    await fireEvent.press(screen.getByLabelText('Record an affirmation'));
    expect(await screen.findByText(/needs the microphone/)).toBeTruthy();
    expect(audio().recorder.record).not.toHaveBeenCalled();
  });
});
