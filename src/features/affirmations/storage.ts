import { Directory, File, Paths } from 'expo-file-system';
import type { Affirmation } from './types';

// Everything lives on the phone: audio in /recordings, the list in affirmations.json.
const recordingsDir = () => new Directory(Paths.document, 'recordings');
const indexFile = () => new File(Paths.document, 'affirmations.json');

export function audioUri(item: Pick<Affirmation, 'fileName'>): string {
  return new File(recordingsDir(), item.fileName).uri;
}

export async function loadAffirmations(): Promise<Affirmation[]> {
  const f = indexFile();
  if (!f.exists) return [];
  try {
    const data = JSON.parse(await f.text());
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function saveAffirmations(list: Affirmation[]): Promise<void> {
  const f = indexFile();
  if (!f.exists) f.create();
  await f.write(JSON.stringify(list));
}

/** Moves a finished recording out of the cache (which the system may clear) into app storage. */
export async function keepRecording(tempUri: string, id: string): Promise<string> {
  const dir = recordingsDir();
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const ext = tempUri.split('.').pop()?.split('?')[0] || 'm4a';
  const fileName = `${id}.${ext}`;
  const src = new File(tempUri);
  await src.move(new File(dir, fileName));
  return fileName;
}

export function deleteRecording(fileName: string): void {
  const f = new File(recordingsDir(), fileName);
  if (f.exists) f.delete();
}
