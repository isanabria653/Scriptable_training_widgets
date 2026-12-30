# Scriptable training widgets

Scriptable iPhone and iPad widgets for triathlon training. They show today's workout from a calendar with all of its text, your week by sport, and a countdown to your race.

> **Disclaimer: this code was created with AI.** All of the code in this repository was created with [Claude Code](https://claude.com/claude-code), Anthropic's AI coding tool. It comes as it is, with no warranty, so use it at your own risk. The widget doesn't connect to Claude, and [your data stays on your device](#privacy). This project is not affiliated with TrainingPeaks, Garmin or Scriptable.

| File | What it is |
| --- | --- |
| `Today's Workout.js` | The widget for a TrainingPeaks calendar, or any other calendar with workouts. Paste this into Scriptable. |
| `My Workout.js` | The same widget, which also checks off workouts from your own Garmin account. It needs a Garmin Personal API key. |
| `workout-core.js` | The part that both share. The scripts above load it and keep it up to date. You don't paste this one. |

## Set it up

1. Update Scriptable to version 1.8 or later, and check that your workouts show up in the Calendar app on your device.
2. In Scriptable, make a new script, paste one of the first two files, and give it the same name.
3. Run it once. It asks for your calendar and your race.
4. Add a large or extra large Scriptable widget. In Edit Widget, choose the script and set When Interacting to Run Script.

## Updates

The widget looks for a new version up to 4 times a day, after it has drawn itself. It tries a new version out first, and keeps the one it has if the download fails or the new version doesn't work. New versions are tried on the owner's own phone first, on the `test` branch, and then move to `main`, which everyone else gets. To update at once, run the script and choose Check for updates.

## Privacy

**Your data stays on your device. Nothing is reported back to the author, to Claude or Anthropic, or to anyone else.** There are no accounts, no analytics and no tracking.

- **Calendar:** the widget reads your workouts from the calendar on your own device. It never changes your calendar or uploads it.
- **Garmin (only in My Workout):** your key is kept in your device's Keychain. Your device uses it to get your activities straight from Garmin, and sends it to nobody else.
- **Race, settings and checks:** they are saved on your device only.
- **Claude:** AI was used to write the code. The widget itself doesn't use AI or connect to Claude.

The widget connects to only two places: GitHub, to download updates, and Garmin, if you added a key. As with any download, GitHub can see that a device asked for the file, but the widget sends it nothing about you or your workouts.
