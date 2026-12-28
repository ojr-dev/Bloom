# Bloom

Affirmations in your own voice, played as wake-up alarms or calm loops, with a watercolor garden that grows as you use the app. ("Bloom" is a working name.)

Built with free tools: Expo, React Native and TypeScript, tested with Jest, and checked on every push by GitHub Actions.

## Run it on your phone (free)

1. Install **Expo Go** from the App Store or Google Play.
2. On a computer with Node.js 22 or newer:
   ```
   npm install
   npx expo start
   ```
3. Scan the QR code with your phone (Camera app on iPhone, Expo Go on Android).

### The Bloom development build (needed for screen-off playback, alarms and the widget)

Expo Go is missing some native pieces Bloom uses. A development build is your own Expo Go with them included. Build it once (free, in Expo's cloud), install it, then keep using `npx expo start` as usual:

```
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile development
```

Open the link it prints on your phone to download and install the app. Rebuild only when the roadmap says a feature adds new native code.

## Check that everything works

```
npm run check
```

This runs the TypeScript type check and every test. GitHub runs the same check on every push, so a broken feature shows up as a red mark on the commit.

## How we work

One feature at a time, in the order in [docs/ROADMAP.md](docs/ROADMAP.md). A feature is finished only when its tests pass, every earlier test still passes, and it works on a real phone.

## Project layout

```
src/app/          screens (every file is a route; (tabs) holds the four tabs)
src/components/   shared pieces of UI
src/theme/        colors, fonts and spacing
__tests__/        tests
docs/             roadmap and notes
```
