import { formatDuration } from '../src/features/affirmations/format';
import { keepRecording, loadAffirmations } from '../src/features/affirmations/storage';

const fs = () => (globalThis as any).__fs;
beforeEach(() => fs().reset());

describe('storage', () => {
  it('returns an empty list when nothing is saved yet', async () => {
    expect(await loadAffirmations()).toEqual([]);
  });

  it('survives a damaged list file', async () => {
    fs().files.set('file:///doc/affirmations.json', '{not json');
    expect(await loadAffirmations()).toEqual([]);
  });

  it('moves a recording from the cache into the recordings folder', async () => {
    fs().files.set('file:///cache/abc.m4a', 'AUDIO');
    const name = await keepRecording('file:///cache/abc.m4a', 'id1');
    expect(name).toBe('id1.m4a');
    expect(fs().files.has('file:///doc/recordings/id1.m4a')).toBe(true);
    expect(fs().files.has('file:///cache/abc.m4a')).toBe(false);
  });
});

describe('formatDuration', () => {
  it.each([
    [0, '0:00'],
    [3000, '0:03'],
    [65400, '1:05'],
  ])('%i ms is %s', (ms, text) => expect(formatDuration(ms)).toBe(text));
});
