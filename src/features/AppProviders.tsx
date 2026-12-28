import { ReactNode } from 'react';
import { AffirmationsProvider } from './affirmations/AffirmationsProvider';
import { PlaylistsProvider } from './playlists/PlaylistsProvider';
import { SessionProvider } from './session/SessionProvider';

// Every app-wide store, in one place. Used by the root layout and by tests.
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <AffirmationsProvider>
      <PlaylistsProvider>
        <SessionProvider>{children}</SessionProvider>
      </PlaylistsProvider>
    </AffirmationsProvider>
  );
}
