# Roadmap

We build one feature at a time. A feature is done only when:

1. Its own tests pass.
2. Every earlier test still passes (`npm run check`, and the GitHub check is green).
3. It works on a real phone, going through its checklist below.

Then we move to the next feature.

| # | Feature | Status | Needs a custom build? |
| --- | --- | --- | --- |
| 0 | Project setup: tabs, theme, fonts, tests, GitHub check | Done | No |
| 1 | Record affirmations: record, play, rename, delete, saved on the phone | Done | No |
| 2 | Playlists: group and reorder affirmations, delete several at once | Done | No |
| 3 | Loop sessions: play a playlist for a set time, keeps going with the screen locked | Done | Yes (screen-off playback) |
| 4 | Wake-up alarms that play your playlist | Built, testing on the phone | Yes (own alarm module in `modules/bloom-alarm`) |
| 5 | Gratitude journal and mood check-in | | No |
| 6 | Garden: plant, points, growth stages, shop | | No |
| 7 | Home screen widget | | Yes |
| 8 | Onboarding and polish | | No |
| Later | Voice cloning, daily horoscope affirmation, healthy places nearby | | |

## Phone checklists

### Feature 0 (passed on Android, Dec 28)
- [x] App opens on the Garden tab
- [x] All four tabs open when tapped
- [x] Headings use the rounded heading font and the background is warm paper

### Feature 1 (passed on Android, Dec 28)
- [x] Tap record, speak, tap stop: the new affirmation appears in the Library
- [x] Tap it to play it back
- [x] Rename it and delete it
- [x] Close the app fully and reopen: recordings are still there
- [x] Recordings under 2 seconds show "too short" instead of saving
- [x] Features 0 checks still pass

### Feature 2 (passed on Android, Dec 28)
- [x] Library > Playlists: create a playlist and name it
- [x] Add affirmations to it
- [x] Move items up and down; the order sticks
- [x] Remove an item from the playlist: the recording is still in Recordings
- [x] Tap an item in the playlist to hear it
- [x] Rename the playlist, then delete it
- [x] Delete a recording that is in a playlist: it disappears from the playlist too
- [x] Close the app fully and reopen: playlists and their order are still there
- [x] Recordings > Select: pick several, delete them together (they also leave any playlists)
- [x] Playlists > Select: pick several, delete them together (recordings stay)
- [x] Features 0 and 1 still pass

### Feature 3 (passed on Android, Dec 28)
- [x] Open a playlist, tap Start loop session, pick a length and a pause, tap Start
- [x] Affirmations play in order, with the chosen pause between them, and start over at the end
- [x] The screen shows what is playing and the time left
- [x] Pause and resume: the time left stops while paused
- [x] Lock the screen: playback keeps going (watch for the media notification)
- [x] Leave the session screen: the "now playing" bar takes you back
- [x] When time is up, the affirmation playing finishes its last word, then "Session complete" shows (never more than 2 minutes over)
- [x] 1 and 2 minute lengths are offered; the dev-only "Skip to last 15s" button jumps ahead
- [x] Stop ends it early
- [x] Features 0 to 2 still pass

### Feature 4 (needs a new development build)
- [ ] Alarms tab: if a "Let Bloom wake you up" card shows, follow its buttons until it disappears
- [ ] New alarm: change the time with the clock, pick days, a playlist and a snooze length, then Save
- [ ] The list shows the alarm with "Rings in …", and the on/off switch works
- [ ] Test button: lock the phone; in about 10 seconds the alarm screen shows over the lock screen
- [ ] Your recordings play in playlist order on the alarm volume, starting quiet and getting louder; the phone vibrates
- [ ] Snooze: it stops, then rings again after the snooze length
- [ ] Stop: it stops, and the notification goes away
- [ ] Set a real alarm 2 to 3 minutes ahead, swipe Bloom away from recent apps, lock the phone: it still rings
- [ ] A "Once" alarm turns itself off after ringing
- [ ] A playlist with no recordings plays the phone's normal alarm sound instead
- [ ] Restart the phone with an alarm set: it still rings
- [ ] Edit and delete an alarm
- [ ] Features 0 to 3 still pass
