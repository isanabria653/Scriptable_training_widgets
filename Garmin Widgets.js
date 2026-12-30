// Garmin Widgets for Scriptable: sleep, overview, training load and pace. Paste this once: it loads the widgets from GitHub and keeps them up to date by itself.
// Run it once in Scriptable to add your Garmin key. Then add widgets (large for pace, medium or large for overview, medium for the others), and in Edit Widget set Parameter to: sleep   or   overview   or   load   or   pace
// To type nothing, run this and choose Add widgets to the Script list. Then pick Garmin Sleep, Garmin Overview, Garmin Load or Garmin Pace under Script.
// DISCLAIMER: this code was created with Claude Code, Anthropic's AI coding tool. Use it at your own risk.
// PRIVACY: your Garmin key and your data stay on this device. Nothing is reported to the author, Claude or anyone else.
// It connects only to GitHub, to download updates, and to Garmin, with your own key.
const SOURCE = "https://raw.githubusercontent.com/isanabria653/Scriptable_training_widgets/main/"
const app = {}

const fm = FileManager.local(), TEST = SOURCE.endsWith("/test/"), CORE = "garmin-widgets-core" + (TEST ? "-test" : "")
const file = name => fm.joinPath(fm.documentsDirectory(), name)
const read = name => { try { return fm.fileExists(file(name)) ? fm.readString(file(name)) : "" } catch (e) { return "" } }
const write = (name, text) => fm.writeString(file(name), text)
const noted = () => { try { return JSON.parse(read(CORE + "-state.json")) || {} } catch (e) { return {} } }
const note = more => write(CORE + "-state.json", JSON.stringify({ ...noted(), ...more }))

// Loads the newest version, tries it out, and only then puts it in place. The version before it is kept.
async function update() {
  if (!SOURCE) return "This copy has no update address yet."
  note({ asked: Date.now() })
  const q = new Request(SOURCE + "garmin-core.js?at=" + Date.now())
  q.timeoutInterval = 20
  let text
  try { text = await q.loadString() } catch (e) { return "Couldn't reach GitHub. The widget keeps the version it has." }
  if (q.response.statusCode !== 200) return "GitHub answered " + q.response.statusCode + ". The widget keeps the version it has."
  if (!text.startsWith("// GARMIN-WIDGETS") || !text.trimEnd().endsWith("// END OF GARMIN-WIDGETS")) return "The download wasn't complete. The widget keeps the version it has."
  const now = read(CORE + ".js")
  if (text === now) return "same"
  if (text === read(CORE + "-bad.js")) return "The newest version has a problem. The widget keeps the version it has."
  try {
    write(CORE + "-next.js", text)
    await importModule(CORE + "-next").run({ ...app, check: true })
  } catch (e) {
    write(CORE + "-bad.js", text)
    return "The newest version has a problem. The widget keeps the version it has."
  }
  if (now) write(CORE + "-last.js", now)
  write(CORE + ".js", text)
  return "new"
}
app.update = update
app.version = () => (read(CORE + ".js").split("\n")[0].match(/\d+/) || ["?"])[0] + (TEST ? " (test copy, gets updates first)" : "")

function say(words) {
  const w = new ListWidget(), t = w.addText(words)
  w.backgroundColor = new Color("#141414")
  t.textColor = new Color("#FFFFFF")
  t.font = Font.semiboldSystemFont(13)
  if (config.runsInWidget) Script.setWidget(w)
  else return w.presentMedium()
}

try {
  let said = ""
  if (!read(CORE + ".js")) said = await update()
  if (!read(CORE + ".js")) await say(said)
  else {
    try { await importModule(CORE).run(app) } catch (e) {
      // The version in use fails: back to the one before it, and never to the failing one again.
      const last = read(CORE + "-last.js")
      if (!last) throw e
      write(CORE + "-bad.js", read(CORE + ".js"))
      write(CORE + ".js", last)
      await importModule(CORE + "-last").run(app)
    }
    // Looks for a new version after the widget is drawn, 4 times a day at most.
    if (config.runsInWidget && Date.now() - (noted().asked || 0) > 6 * 3600000) await update()
  }
} catch (e) {
  await say("The widget couldn't start: " + e.message)
}
Script.complete()
