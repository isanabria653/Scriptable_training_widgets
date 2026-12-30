# Scriptable training widgets

Scriptable iPhone and iPad widgets for triathlon training. They show today's workout from a calendar with all of its text, your week by sport, and a countdown to your race. A second set shows your sleep, your day and your training load from Garmin.

> **Disclaimer: this code was created with AI.** All of the code in this repository was created with [Claude Code](https://claude.com/claude-code), Anthropic's AI coding tool. It comes as it is, with no warranty, so use it at your own risk. The widgets don't connect to Claude, and [your data stays on your device](#privacy). This project is not affiliated with TrainingPeaks, Garmin or Scriptable.

| File | What it is |
| --- | --- |
| `Today's Workout.js` | The widget for a TrainingPeaks calendar, or any other calendar with workouts. Paste this into Scriptable. |
| `My Workout.js` | The same widget, which also checks off workouts from your own Garmin account. It needs a Garmin Personal API key. |
| `Garmin Widgets.js` | Four widgets from your own Garmin account: sleep, daily overview, training load and pace. It needs a Garmin Personal API key. |
| `workout-core.js`, `garmin-core.js` | The parts that the scripts above load and keep up to date. You don't paste these. |

## Set up the workout widgets

1. Update Scriptable to version 1.8 or later, and check that your workouts show up in the Calendar app on your device.
2. In Scriptable, make a new script, paste one of the first two files, and give it the same name.
3. Run it once. It asks for your calendar and your race.
4. Add a large or extra large Scriptable widget. In Edit Widget, choose the script and set When Interacting to Run Script.
5. For a widget that opens on tomorrow's workout, run the script and choose Add widgets to the Script list. Then pick Tomorrow's Workout (or My Workout Tomorrow) under Script. Typing `tomorrow` as the Parameter does the same.

## Set up the Garmin widgets

1. Sign in to Garmin Connect in a web browser and create a key on the [Personal API Key page](https://connect.garmin.com/app/settings/personalApiToken). Garmin shows it only once, so save it in a password manager and never share it.
2. In Scriptable, make a new script, paste `Garmin Widgets.js`, and name it Garmin Widgets.
3. Run it once and paste your key when it asks.
4. Add a Scriptable widget, large for `pace`, medium or large for `overview`, and medium for the others. To pick widgets from a list, run the script and choose Add widgets to the Script list. Then in Edit Widget, choose Garmin Sleep, Garmin Overview, Garmin Load or Garmin Pace under Script, and leave Parameter empty. Or choose Garmin Widgets and type one of these as the Parameter:

| Parameter | What it shows |
| --- | --- |
| `sleep` | Last night's score, length and stages, with your last seven nights |
| `overview` | Sleep score, Body Battery, steps, and swim, bike, run and strength time this week. The large size adds each day of the week by sport, and your training load |
| `load` | Acute training load over four weeks, against your optimal range |
| `pace` | Swim and run pace and bike speed for each workout of the last four weeks, with the average |

Garmin's Personal API gives the load of each workout, but not acute load, chronic load or the optimal range. The `load` widget estimates them on your device, so its numbers can differ from the ones in Garmin Connect.

## Updates

Each widget looks for a new version up to 4 times a day, after it has drawn itself. It tries a new version out first, and keeps the one it has if the download fails or the new version doesn't work. New versions are tried on the owner's own phone first, on the `test` branch, and then move to `main`, which everyone else gets. To update at once, run the script and choose Check for updates.

## Privacy

**Your data stays on your device. Nothing is reported back to the author, to Claude or Anthropic, or to anyone else.** There are no accounts, no analytics and no tracking.

- **Calendar:** the widget reads your workouts from the calendar on your own device. It never changes your calendar or uploads it.
- **Garmin (only in My Workout and Garmin Widgets):** your key is kept in your device's Keychain. Your device uses it to get your data straight from Garmin, and sends it to nobody else. The last download is saved on your device, so the widgets still work without a connection.
- **Race, settings and checks:** they are saved on your device only.
- **Claude:** AI was used to write the code. The widgets themselves don't use AI or connect to Claude.

The widgets connect to only two places: GitHub, to download updates, and Garmin, if you added a key. As with any download, GitHub can see that a device asked for the file, but the widgets send it nothing about you, your health or your workouts.
