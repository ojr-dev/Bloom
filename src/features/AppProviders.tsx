import { ReactNode } from 'react';
import { AffirmationsProvider } from './affirmations/AffirmationsProvider';
import { AlarmsProvider } from './alarms/AlarmsProvider';
import { JournalProvider } from './journal/JournalProvider';
import { PlaylistsProvider } from './playlists/PlaylistsProvider';
import { SessionProvider } from './session/SessionProvider';

// Every app-wide store, in one place. Used by the root layout and by tests.
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <AffirmationsProvider>
      <PlaylistsProvider>
        <AlarmsProvider>
          <JournalProvider>
            <SessionProvider>{children}</SessionProvider>
          </JournalProvider>
        </AlarmsProvider>
      </PlaylistsProvider>
    </AffirmationsProvider>
  );
}
