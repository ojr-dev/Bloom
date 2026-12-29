import { useCallback, useEffect, useState } from 'react';
import { AppState, PermissionsAndroid, Platform, StyleSheet, Text, View } from 'react-native';
import { AlarmPermissions, BloomAlarm } from '../../../modules/bloom-alarm';
import { Button } from '../../components/Button';
import { colors, fonts, radius, space } from '../../theme';

/** Walks through the three Android switches an alarm needs. Hides itself once they're all on. */
export function PermissionsCard() {
  const [perms, setPerms] = useState<AlarmPermissions | null>(null);

  const refresh = useCallback(() => {
    if (BloomAlarm) setPerms(BloomAlarm.getPermissions());
  }, []);

  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  if (!BloomAlarm || !perms) return null;
  if (perms.notifications && perms.exactAlarms && perms.fullScreen) return null;

  const allowNotifications = async () => {
    if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
      const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
      refresh();
      if (r !== PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) return;
    }
    BloomAlarm?.openNotificationSettings();
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Let Bloom wake you up</Text>
      <Text style={styles.text}>Android needs a few switches turned on so alarms can ring with the screen locked.</Text>
      {!perms.notifications && (
        <Button label="Allow notifications" icon="notifications-outline" kind="primary" onPress={allowNotifications} />
      )}
      {perms.notifications && !perms.exactAlarms && (
        <Button
          label="Allow alarms at exact times"
          icon="alarm-outline"
          kind="primary"
          onPress={() => BloomAlarm?.openExactAlarmSettings()}
        />
      )}
      {perms.notifications && perms.exactAlarms && !perms.fullScreen && (
        <Button
          label="Allow full-screen alarms"
          icon="phone-portrait-outline"
          kind="primary"
          onPress={() => BloomAlarm?.openFullScreenSettings()}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderColor: colors.petal,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space.md,
    gap: space.sm,
  },
  title: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.ink },
  text: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.muted },
});
