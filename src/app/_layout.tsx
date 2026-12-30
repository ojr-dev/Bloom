import { DMSans_400Regular, DMSans_500Medium, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import { Outfit_600SemiBold } from '@expo-google-fonts/outfit';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AppProviders } from '../features/AppProviders';
import { colors, fonts } from '../theme';

export default function RootLayout() {
  const [loaded] = useFonts({ DMSans_400Regular, DMSans_500Medium, DMSans_700Bold, Outfit_600SemiBold });

  // Keep the screen blank until fonts are ready, so text never jumps.
  if (!loaded) return null;

  return (
    <AppProviders>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: colors.paper },
          headerStyle: { backgroundColor: colors.paper },
          headerTintColor: colors.ink,
          headerTitleStyle: { fontFamily: fonts.bodyBold },
          headerShadowVisible: false,
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="playlist/[id]" options={{ title: 'Playlist' }} />
        <Stack.Screen name="session" options={{ title: 'Loop session' }} />
        <Stack.Screen name="alarm/[id]" options={{ title: 'Alarm' }} />
        <Stack.Screen name="journal/[date]" options={{ title: 'Journal' }} />
        <Stack.Screen name="emotions" options={{ title: 'Emotions and colors' }} />
      </Stack>
    </AppProviders>
  );
}
