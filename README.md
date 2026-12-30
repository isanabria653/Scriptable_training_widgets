# Scriptable training widgets

Scriptable iPhone and iPad widgets for triathlon training. They show today's workout from a calendar with all of its text, your week by sport, and a countdown to your race.

> **Disclaimer: this code was created with AI.** All of the code in this repository was created with [Claude Code](https://claude.com/claude-code), Anthropic's AI coding tool. It comes as it is, with no warranty, so use it at your own risk. This project is not affiliated with TrainingPeaks, Garmin or Scriptable.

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

Your calendar, race and checks stay on your device. A Garmin key is kept in the device's Keychain and is sent only to Garmin. None of it is in these files.
