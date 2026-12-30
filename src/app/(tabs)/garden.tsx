import { ComingSoon, Screen } from '../../components/Screen';

export default function GardenScreen() {
  return (
    <Screen title="Your garden" subtitle="Grows a little every time you show up">
      <ComingSoon feature="Coming soon" text="Your peony or cherry blossom, points, and the garden shop." />
    </Screen>
  );
}
