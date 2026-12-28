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

Features 4 (alarms) and 7 (widget) need a custom build of the app instead of Expo Go. The roadmap says when.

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
