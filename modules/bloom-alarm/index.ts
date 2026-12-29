import { requireOptionalNativeModule } from 'expo';

/** One alarm as the native side wants it. `days` bit 0 = Sunday … bit 6 = Saturday; 0 = one time. */
export type NativeAlarm = {
  id: string;
  hour: number;
  minute: number;
  days: number;
  enabled: boolean;
  label: string;
  /** file:// URIs of the recordings to play, in order. Empty plays the phone's alarm sound. */
  files: string[];
  snoozeMinutes: number;
};

export type AlarmPermissions = { notifications: boolean; exactAlarms: boolean; fullScreen: boolean };

type Native = {
  sync(json: string): void;
  scheduleTest(json: string, seconds: number): void;
  isRinging(): boolean;
  stopRinging(): void;
  consumeAutoDisabled(): string[];
  getPermissions(): AlarmPermissions;
  openNotificationSettings(): void;
  openExactAlarmSettings(): void;
  openFullScreenSettings(): void;
};

// Null in Expo Go and on the web: alarms need Bloom's own build.
const native = requireOptionalNativeModule<Native>('BloomAlarm');

export const BloomAlarm = native
  ? {
      available: true as const,
      sync: (alarms: NativeAlarm[]) => native.sync(JSON.stringify(alarms)),
      scheduleTest: (alarm: NativeAlarm, seconds: number) => native.scheduleTest(JSON.stringify(alarm), seconds),
      isRinging: () => native.isRinging(),
      stopRinging: () => native.stopRinging(),
      consumeAutoDisabled: () => native.consumeAutoDisabled(),
      getPermissions: () => native.getPermissions(),
      openNotificationSettings: () => native.openNotificationSettings(),
      openExactAlarmSettings: () => native.openExactAlarmSettings(),
      openFullScreenSettings: () => native.openFullScreenSettings(),
    }
  : null;
