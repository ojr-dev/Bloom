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
| 4 | Wake-up alarms that play your playlist | Done | Yes (own alarm module in `modules/bloom-alarm`) |
| 5 | Journal and mood colors: several moods a day, own emotions and colors, graph over time | Built, testing on the phone | No |
| 6 | Speak-along mode for loop sessions | | No |
| 7 | Writing better affirmations: values step, believability check, first-recording reassurance | | No |
| 8 | Garden: plant, points, growth stages, shop | | No |
| 9 | Rehearsal session, about 5 minutes, ending in a recorded "If X happens, I will Y" | | No |
| 10 | Proof library: journal entries saved as "a time I did this", recorded and linked to an affirmation | | No |
| 11 | 9-week path with weekly themes, tied to the wake-up alarm | | No |
| 12 | Home screen widget | | Yes |
| 13 | Onboarding and polish | | No |
| Later | Sleep wind-down, second version of a line using your own name, daily horoscope affirmation, healthy places nearby, voice cloning (last) | | |

## Changes based on research (Dec 30)

Bloom is active practice in your own voice, not passive listening. The evidence is modest, so these are features to test, not proven effects.

**Speak-along (6).** In the pause after each affirmation, show its text and "Now say it". The pause is at least as long as the recording. Toggle: Listen / Speak along. Never record during this mode.

**Writing better affirmations (7).**
- Before the first recording: pick a value, answer "Why does this matter to me?", then write the affirmation. Can be skipped.
- After writing a line: "How believable is this?", 1 to 10. At 5 or below, suggest "I'm learning to..." or "I'm someone who practices...". Never block saving.
- First recording: "Recorded voices sound strange to almost everyone." Easy to re-record.
- Weekly: "How true does this line feel now?" for each active affirmation.

**Rehearsal (9).** Relax, picture a specific situation, see yourself handle it, name the obstacle, record the plan.

**Proof library (10).** A proof recording can play right after the affirmation it is linked to.

**Rules for every feature**
- No streaks. Omar decided this on Dec 30; the mood graph replaced the one in the journal.
- Longer loops never earn more garden points.
- Sleep mode is a wind-down that fades out and stops. No overnight looping.
- After several low mood check-ins, offer gentler lines and support resources. (Not built yet.)
- Measure on the device only: days practiced per week, and speak-along versus listen-only sessions.
- Don't say: reprogram your subconscious, rewire your brain, 21 days, clinically proven, or treats anxiety or depression.
- Do say: practice kinder self-talk in your own voice.

**Data to add**
- affirmations: text, value, believability (1 to 10), updatedAt
- evidence: id, affirmationId, journalEntryId, audioPath, createdAt
- plans: id, affirmationId, obstacle, response, audioPath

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

### Feature 4 (passed on Android, Dec 29)
- [x] Alarms tab: if a "Let Bloom wake you up" card shows, follow its buttons until it disappears
- [x] New alarm: change the time with the clock, pick days, a playlist and a snooze length, then Save
- [x] The list shows the alarm with "Rings in …", and the on/off switch works
- [x] Test button: lock the phone; in about 10 seconds the alarm screen shows over the lock screen
- [x] Your recordings play in playlist order on the alarm volume, starting quiet and getting louder; the phone vibrates
- [x] Snooze: it stops, then rings again after the snooze length
- [x] Stop: it stops, and the notification goes away
- [x] Set a real alarm 2 to 3 minutes ahead, swipe Bloom away from recent apps, lock the phone: it still rings
- [x] A "Once" alarm turns itself off after ringing
- [x] A playlist with no recordings plays the phone's normal alarm sound instead
- [x] Restart the phone with an alarm set: it still rings
- [x] Edit and delete an alarm
- [x] Features 0 to 3 still pass

### Feature 5 (no new build needed)
- [ ] Journal tab: entries written before this update are still there, with their old mood color
- [ ] Tap an emotion: it is logged right away with the time. Tap two more: all are listed
- [ ] The graph's bar for today is the blend of those colors; below it, each color shows separately
- [ ] Tap a logged mood to remove it: the blend changes
- [ ] Tap another day on the graph to see its colors, then "Open this day" to fill it in or edit it
- [ ] Switch between Week and Month, and use the arrows to look back
- [ ] Tap the brush button beside Week and Month: the graph becomes a paint stroke, oldest day on the left, newest at the brush
- [ ] Tap along the stroke to pick a day. Close the app and reopen: it still shows the stroke
- [ ] Edit: change an emotion's color and level, add a new emotion, delete one. Past days keep deleted emotions
- [ ] Write three good things and a note, then save while the keyboard is open
- [ ] Close the app fully and reopen: moods, colors and writing are still there
- [ ] No streak shows anywhere
- [ ] Features 0 to 4 still pass
