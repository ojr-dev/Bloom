export type Affirmation = {
  id: string;
  title: string;
  /** File name inside the recordings folder (not a full path, so it survives app updates). */
  fileName: string;
  durationMs: number;
  createdAt: number;
};
