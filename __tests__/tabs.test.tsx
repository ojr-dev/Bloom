import { Slot } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { AffirmationsProvider } from '../src/features/affirmations/AffirmationsProvider';
import TabLayout from '../src/app/(tabs)/_layout';
import AlarmsScreen from '../src/app/(tabs)/alarms';
import GardenScreen from '../src/app/(tabs)/garden';
import JournalScreen from '../src/app/(tabs)/journal';
import LibraryScreen from '../src/app/(tabs)/library';
import Index from '../src/app/index';

// Feature 0: the app opens on the Garden tab and all four tabs exist.
function RootLayout() {
  return (
    <AffirmationsProvider>
      <Slot />
    </AffirmationsProvider>
  );
}

const routes = {
  _layout: RootLayout,
  index: Index,
  '(tabs)/_layout': TabLayout,
  '(tabs)/alarms': AlarmsScreen,
  '(tabs)/library': LibraryScreen,
  '(tabs)/garden': GardenScreen,
  '(tabs)/journal': JournalScreen,
};

describe('tabs', () => {
  it('opens on the garden', async () => {
    const r = await renderRouter(routes, { initialUrl: '/' });
    expect(await r.findByText('Your garden')).toBeTruthy();
    expect(r).toHavePathname('/garden');
  });

  it.each([
    ['/alarms', 'Alarms'],
    ['/library', 'Library'],
    ['/journal', 'Journal'],
  ])('shows the %s tab', async (url: string, title: string) => {
    const r = await renderRouter(routes, { initialUrl: url });
    expect(await r.findByRole('header', { name: title })).toBeTruthy();
  });

  it('has all four tab buttons', async () => {
    const r = await renderRouter(routes, { initialUrl: '/garden' });
    for (const label of ['Alarms', 'Library', 'Garden', 'Journal']) {
      expect((await r.findAllByText(label)).length).toBeGreaterThan(0);
    }
  });
});
