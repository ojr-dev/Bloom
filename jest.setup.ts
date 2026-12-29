/* In-memory stand-ins for the phone's microphone, speaker and storage, so tests run anywhere. */

jest.mock('expo-file-system', () => {
  const files = new Map<string, string>();
  const dirs = new Set<string>();
  const join = (parts: any[]) =>
    parts
      .map((p) => (typeof p === 'string' ? p : p.uri))
      .reduce((a: string, b: string) => a.replace(/\/+$/, '') + '/' + b.replace(/^\/+/, ''));
  class Directory {
    uri: string;
    constructor(...parts: any[]) {
      this.uri = join(parts);
    }
    get exists() {
      return dirs.has(this.uri);
    }
    create() {
      dirs.add(this.uri);
    }
  }
  class File {
    uri: string;
    constructor(...parts: any[]) {
      this.uri = join(parts);
    }
    get name() {
      return this.uri.split('/').pop() as string;
    }
    get exists() {
      return files.has(this.uri);
    }
    create() {
      files.set(this.uri, '');
    }
    async write(t: string) {
      files.set(this.uri, t);
    }
    async text() {
      return files.get(this.uri) ?? '';
    }
    async move(dest: any) {
      const to = dest instanceof File ? dest.uri : join([dest, this.name]);
      if (!files.has(this.uri)) throw new Error('missing source ' + this.uri);
      files.set(to, files.get(this.uri) as string);
      files.delete(this.uri);
      this.uri = to;
    }
    delete() {
      files.delete(this.uri);
    }
  }
  const Paths = { document: new Directory('file:///doc'), cache: new Directory('file:///cache') };
  (globalThis as any).__fs = { files, dirs, reset: () => (files.clear(), dirs.clear()) };
  return { File, Directory, Paths };
});

jest.mock('expo-audio', () => {
  const React = require('react');
  const listeners = new Set<() => void>();
  let n = 0;
  const recorder: any = {
    isRecording: false,
    durationMillis: 0,
    uri: null,
    prepared: false,
    // Like the real recorder: preparing twice without stopping is an error.
    prepareToRecordAsync: jest.fn(async () => {
      if (recorder.prepared) throw new Error('AudioRecorder has already been prepared.');
      recorder.prepared = true;
    }),
    record: jest.fn(() => {
      recorder.isRecording = true;
      recorder.durationMillis = 0;
      if (!audio.stateLag) listeners.forEach((l) => l());
    }),
    stop: jest.fn(async () => {
      recorder.isRecording = false;
      recorder.prepared = false;
      recorder.uri = `file:///cache/rec-${++n}.m4a`;
      (globalThis as any).__fs.files.set(recorder.uri, 'AUDIO');
      listeners.forEach((l) => l());
    }),
  };
  const player = {
    replace: jest.fn(),
    play: jest.fn(),
    pause: jest.fn(),
    seekTo: jest.fn(async () => {}),
  };
  const audio: any = {
    recorder,
    player,
    micGranted: true,
    // When true, the recorder's reported state lags behind, like on a real phone.
    stateLag: false,
    reset() {
      recorder.isRecording = false;
      recorder.prepared = false;
      recorder.durationMillis = 0;
      audio.micGranted = true;
      audio.stateLag = false;
      audio.playlists = [];
    },
    setDuration(ms: number) {
      recorder.durationMillis = ms;
      listeners.forEach((l) => l());
    },
  };
  // Native playlist used by loop sessions.
  audio.playlists = [] as any[];
  const createAudioPlaylist = jest.fn((opts: any) => {
    const pl: any = {
      sources: opts.sources,
      loop: opts.loop,
      volume: 1,
      currentIndex: 0,
      playing: false,
      calls: [] as string[],
      play: jest.fn(() => {
        pl.playing = true;
        pl.calls.push('play');
      }),
      pause: jest.fn(() => {
        pl.playing = false;
        pl.calls.push('pause');
      }),
      setActiveForLockScreen: jest.fn(() => pl.calls.push('lockscreen')),
      clearLockScreenControls: jest.fn(() => pl.calls.push('clearLockscreen')),
      destroy: jest.fn(() => pl.calls.push('destroy')),
    };
    audio.playlists.push(pl);
    return pl;
  });
  (globalThis as any).__audio = audio;
  return {
    RecordingPresets: { HIGH_QUALITY: {} },
    createAudioPlaylist,
    requestRecordingPermissionsAsync: jest.fn(async () => ({ granted: audio.micGranted })),
    setAudioModeAsync: jest.fn(async () => {}),
    useAudioRecorder: () => recorder,
    useAudioRecorderState: () => {
      const [, force] = React.useReducer((x: number) => x + 1, 0);
      React.useEffect(() => {
        listeners.add(force);
        return () => {
          listeners.delete(force);
        };
      }, []);
      return { isRecording: recorder.isRecording, durationMillis: recorder.durationMillis, canRecord: true };
    },
    useAudioPlayer: () => player,
    useAudioPlayerStatus: () => ({ didJustFinish: false, playing: false }),
  };
});

jest.mock('./src/lib/runtime', () => ({ isExpoGo: jest.fn(() => false) }));

// Feature 4: a stand-in for Bloom's native alarm module. `__alarm.available = false` acts like Expo Go.
jest.mock('./modules/bloom-alarm', () => {
  const state: any = {
    available: true,
    synced: [] as any[][],
    tests: [] as { alarm: any; seconds: number }[],
    autoDisabled: [] as string[],
    perms: { notifications: true, exactAlarms: true, fullScreen: true },
  };
  state.reset = () => {
    state.available = true;
    state.synced = [];
    state.tests = [];
    state.autoDisabled = [];
    state.perms = { notifications: true, exactAlarms: true, fullScreen: true };
  };
  (globalThis as any).__alarm = state;
  const api = {
    available: true,
    sync: jest.fn((alarms: any[]) => state.synced.push(alarms)),
    scheduleTest: jest.fn((alarm: any, seconds: number) => state.tests.push({ alarm, seconds })),
    isRinging: jest.fn(() => false),
    stopRinging: jest.fn(),
    consumeAutoDisabled: jest.fn(() => {
      const ids = state.autoDisabled;
      state.autoDisabled = [];
      return ids;
    }),
    getPermissions: jest.fn(() => ({ ...state.perms })),
    openNotificationSettings: jest.fn(),
    openExactAlarmSettings: jest.fn(),
    openFullScreenSettings: jest.fn(),
  };
  return {
    get BloomAlarm() {
      return state.available ? api : null;
    },
  };
});

jest.mock('@react-native-community/datetimepicker', () => {
  const picker: any = { next: null as Date | null };
  (globalThis as any).__picker = picker;
  return {
    DateTimePickerAndroid: {
      open: jest.fn(({ onChange }: any) => {
        if (picker.next) onChange({ type: 'set' }, picker.next);
        else onChange({ type: 'dismissed' });
      }),
    },
  };
});
