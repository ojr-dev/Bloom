import { Redirect } from 'expo-router';

// The app opens on the Garden tab.
export default function Index() {
  return <Redirect href="/garden" />;
}
