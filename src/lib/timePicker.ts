import { Platform, TurboModuleRegistry } from 'react-native';

type OpenTimePicker = (args: {
  value: Date;
  mode: 'time';
  onChange: (event: { type: string }, date?: Date) => void;
}) => void;

/**
 * Android's clock picker, or null when this build doesn't include it (an older development build,
 * Expo Go without it, iOS or web). Loaded lazily so a missing native part can never crash a screen.
 */
export function getAndroidTimePicker(): OpenTimePicker | null {
  if (Platform.OS !== 'android') return null;
  if (!TurboModuleRegistry.get('RNCDatePicker')) return null;
  try {
    return require('@react-native-community/datetimepicker').DateTimePickerAndroid.open;
  } catch {
    return null;
  }
}
