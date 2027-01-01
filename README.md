# TriGlance

Your triathlon training at a glance: iPhone and iPad widgets for the [Scriptable](https://scriptable.app) app. They show today's workout from your calendar with all of its text, your week by sport, and a countdown to your race. If you use Garmin, TriGlance also checks off your workouts and adds widgets for your sleep, your day, your training load, your fitness and form, and your pace.

> **Disclaimer: this code was created with AI.** All of the code in this repository was created with [Claude Code](https://claude.com/claude-code), Anthropic's AI coding tool. It comes as it is, with no warranty, so use it at your own risk. The widgets don't connect to Claude, and [your data stays on your device](#privacy). This project is not affiliated with TrainingPeaks, Garmin or Scriptable.

| File | What it is for |
| --- | --- |
| `TriGlance.js` | The one script you paste into Scriptable. |
| `triglance-core.js` | All of the widgets. `TriGlance.js` downloads this file and keeps it up to date, so you don't paste it. |

## Set it up

1. Update Scriptable to version 1.8 or later, and check that your workouts show up in the Calendar app on your device. A TrainingPeaks calendar works, and so does any other calendar with workouts.
2. In Scriptable, make a new script, paste [`TriGlance.js`](TriGlance.js), and name it TriGlance.
3. Run it once. It asks for your calendar and your race, and then whether you want to connect Garmin. You can skip Garmin and add it later.
4. Run it again and choose Add widgets to the Script list.
5. Add a Scriptable widget to your Home Screen. In Edit Widget, set Script to TriGlance Calendar and When Interacting to Run Script.

Keep the script named TriGlance too. You run that one to change your settings.

### Connect Garmin (optional)

1. Sign in to Garmin Connect in a web browser and create a key on the [Personal API Key page](https://connect.garmin.com/app/settings/personalApiToken). Garmin shows it only once, so save it in a password manager and never share it.
2. Run TriGlance, choose Connect Garmin, and paste your key.
3. Run it again and choose Add widgets to the Script list. Then you can pick TriGlance Sleep, TriGlance Overview, TriGlance Load, TriGlance Performance or TriGlance Pace under Script in Edit Widget.

## The widgets

| Script | Sizes | What it shows |
| --- | --- | --- |
| TriGlance Calendar | Medium | The countdown, the day's workouts and your week. From 7 PM it shows tomorrow, once today is done |
| TriGlance Calendar | Large, extra large | The countdown, the workout with all of its text, your week, and how much of it is done for each sport |
| TriGlance Calendar | Small, Lock Screen | The day's workout, or the countdown in the round Lock Screen size |
| TriGlance Sleep | Medium | Last night's score, length and stages, with your last seven nights |
| TriGlance Overview | Medium, large | Sleep score, Body Battery, steps, and swim, bike, run and strength time this week. The large size adds each day of the week by sport, and your training load |
| TriGlance Load | Medium | Acute training load over four weeks, against your optimal range |
| TriGlance Performance | Medium, large | Fitness, fatigue and form over up to 90 days, and where they go in the next two weeks if you rest |
| TriGlance Pace | Large | Swim and run pace and bike speed for each workout of the last four weeks, with the average |

Tap a workout's icon to check it off, and tap a day to see its workouts. Tap a Garmin widget to get the latest data from Garmin. It then shows the time of that data until its next refresh. The overview always shows it. Instead of picking a Garmin widget under Script, you can also pick TriGlance and type `sleep`, `overview`, `load`, `performance` or `pace` as the Parameter.

The overview asks Garmin for your steps and Body Battery every 15 minutes at most, and iOS often waits longer. The numbers are as new as your watch's last sync with the Garmin Connect app. Garmin limits how many requests a key can make, so TriGlance asks for the other data less often, and waits if Garmin says there were too many.

Garmin's Personal API gives the load of each workout, but not acute load, chronic load or the optimal range. TriGlance estimates them on your device, so its numbers can differ from the ones in Garmin Connect.

TriGlance Performance works like the Performance Management Chart in TrainingPeaks. Fitness is the average daily load with a time constant of 42 days, fatigue the same with 7 days, and form is yesterday's fitness minus yesterday's fatigue. It uses Garmin's load of each workout and not TSS, so the numbers differ from the ones in TrainingPeaks. Form reads Fresh above 5, Neutral down to −10, Tired down to −30, and Very tired below that. These limits are a rough guide. It counts the last 30 weeks, and only workouts that Garmin gives a load.

## Updates

TriGlance looks for a new version up to 4 times a day, after a widget has drawn itself. It tries a new version out first, and keeps the one it has if the download fails or the new version doesn't work. New versions are tried on the owner's own phone first, on the `test` branch, and then move to `main`, which everyone else gets. To update at once, run TriGlance and choose Check for updates.

## Privacy

**Your data stays on your device. Nothing is reported back to the author, to Claude or Anthropic, or to anyone else.** There are no accounts, no analytics and no tracking.

- **Calendar:** TriGlance reads your workouts from the calendar on your own device. It never changes your calendar or uploads it.
- **Garmin (only if you connect it):** your key is kept in your device's Keychain. Your device uses it to get your data straight from Garmin, and sends it to nobody else. The last download is saved on your device, so the widgets still work without a connection.
- **Race, settings and checks:** they are saved on your device only.
- **Claude:** AI was used to write the code. The widgets themselves don't use AI or connect to Claude.

TriGlance connects to only two places: GitHub, to download updates, and Garmin, if you added a key. As with any download, GitHub can see that a device asked for the file, but TriGlance sends it nothing about you, your health or your workouts.

## License

Copyright © 2026 isanabria653. All rights reserved.

You're welcome to install TriGlance and use it for yourself, for free, with its automatic updates. Please don't change it, republish it or sell it, in whole or in part. To share it, send people the link to this page. The full terms are in [LICENSE](LICENSE).
