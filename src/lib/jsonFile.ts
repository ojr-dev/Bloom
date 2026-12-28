import { File, Paths } from 'expo-file-system';

// Small helpers for lists saved as JSON files in the app's own storage.
export async function readJson<T>(name: string, fallback: T): Promise<T> {
  const f = new File(Paths.document, name);
  if (!f.exists) return fallback;
  try {
    return JSON.parse(await f.text()) as T;
  } catch {
    return fallback;
  }
}

export async function writeJson(name: string, value: unknown): Promise<void> {
  const f = new File(Paths.document, name);
  if (!f.exists) f.create();
  await f.write(JSON.stringify(value));
}
