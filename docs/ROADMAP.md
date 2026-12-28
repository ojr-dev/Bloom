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
| 2 | Playlists: group and reorder affirmations | Testing on phone | No |
| 3 | Loop sessions: play a playlist for a set time, keeps going with the screen locked | | No |
| 4 | Wake-up alarms that play your playlist | | Yes |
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

### Feature 2
- [ ] Library > Playlists: create a playlist and name it
- [ ] Add affirmations to it
- [ ] Move items up and down; the order sticks
- [ ] Remove an item from the playlist: the recording is still in Recordings
- [ ] Tap an item in the playlist to hear it
- [ ] Rename the playlist, then delete it
- [ ] Delete a recording that is in a playlist: it disappears from the playlist too
- [ ] Close the app fully and reopen: playlists and their order are still there
- [ ] Recordings > Select: pick several, delete them together (they also leave any playlists)
- [ ] Playlists > Select: pick several, delete them together (recordings stay)
- [ ] Features 0 and 1 still pass
