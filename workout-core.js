// WORKOUT-WIDGET 6
// DISCLAIMER: this code was created with Claude Code, Anthropic's AI coding tool. Use it at your own risk.
// The shared part of the Today's Workout widgets for Scriptable. The small starter scripts load this file and keep it up to date.
// It holds no personal details: the calendar, the race and any key stay on each person's own device.
module.exports.run = async app => {
const DAY = 86400000
const INK = "#FFFFFF", GRAY = "#AEAEB2", GREEN = "#30D158"
const SPORTS = {
  swim: { name: "Swim", icon: "figure.pool.swim", color: "#3B8CFF" },
  bike: { name: "Bike", icon: "bicycle", color: "#2BB24C" },
  run: { name: "Run", icon: "figure.run", color: "#F08200" },
  lift: { name: "Strength", icon: "dumbbell.fill", color: "#E5484D" },
  walk: { name: "Walk", icon: "figure.walk", color: "#D4A72C" },
  off: { name: "Day off", icon: "moon.fill", color: "#AEAEB2" },
  other: { name: "Workout", icon: "stopwatch", color: "#AEAEB2" },
}
const TYPES = [["off", /day off|\brest\b/i], ["swim", /swim/i], ["bike", /bike|\bride\b|cycl|\bmtb\b|zwift/i],
  ["run", /\brun/i], ["lift", /strength|lift|weight/i], ["walk", /walk|hik/i]]

// ---------- Days ----------
// A day is a whole number, so that adding 1 is always the next day.
const dayOf = date => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY
const dateOf = day => { const u = new Date(day * DAY); return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate()) }
const mondayOf = day => day - (day + 3) % 7
const SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
const LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const TODAY = dayOf(new Date())
const fullDate = day => { const d = dateOf(day); return LONG[(day + 3) % 7] + ", " + ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][d.getMonth()] + " " + d.getDate() + ", " + d.getFullYear() }
const dateText = day => { const d = dateOf(day); return MONTHS[d.getMonth()] + " " + d.getDate() }
const sayDay = (day, names = LONG) => day === TODAY ? "Today" : day === TODAY + 1 ? "Tomorrow" : names[(day + 3) % 7]

// ---------- Settings, kept on this device ----------
const fm = FileManager.local()
const local = name => fm.joinPath(fm.documentsDirectory(), name)
const FILE = local(app.store + "-settings.json")
let settings = {}
try { if (fm.fileExists(FILE)) settings = JSON.parse(fm.readString(FILE)) || {}
  // A new version of the widget starts with the calendar and the race of the other one.
  else if (app.copy && fm.fileExists(local(app.copy + "-settings.json"))) settings = { ...JSON.parse(fm.readString(local(app.copy + "-settings.json"))), picks: {} }
} catch (e) { settings = {} }
const save = () => fm.writeString(FILE, JSON.stringify(settings))

// ---------- Reading the workouts ----------
const plain = s => String(s || "").replace(/<br\s*\/?>|<\/(p|div|li)>/gi, "\n").replace(/<[a-z/][^>]*>/gi, "")
  .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&")
// The lines that TrainingPeaks adds itself. All other lines are the coach's, and are shown whole.
const FACTS = [["type", /^Workout type:\s*(.*)$/i], ["time", /^Planned Time:\s*(\d+:\d\d)\s*$/i],
  ["dist", /^(?:Distance Planned|Planned Distance):\s*([\d.,]+ ?\w+)\s*$/i],
  ["didTime", /^Actual Time:\s*(\d+:\d\d)\s*$/i], ["didDist", /^Actual Distance:\s*([\d.,]+ ?\w+)\s*$/i]]
const minutesOf = v => { const m = String(v || "").match(/^(\d+):(\d\d)$/); return m ? m[1] * 60 + +m[2] : 0 }
const span = min => [min >= 60 ? Math.floor(min / 60) + " h" : "", min % 60 ? min % 60 + " min" : ""].filter(Boolean).join(" ")

function readEvent(e) {
  const f = {}
  const text = plain(e.notes).replace(/\r/g, "").split("\n").map(s => s.replace(/\s+/g, " ").trim()).filter(s => {
    for (const [k, form] of FACTS) {
      const m = s.match(form)
      if (m && f[k] === undefined) { f[k] = m[1].trim(); return false }
    }
    return true
  })
  const did = !!(f.didTime || f.didDist)
  const words = (did ? text.filter(s => !/^(Speed|Pace):\s*[\d.:]+ \S+$/i.test(s)) : text).join("\n").replace(/\n{3,}/g, "\n\n").trim()
  // Only recorded, never planned, such as a walk that the watch picked up.
  if (did && !f.time && !f.dist && !words) return null
  const name = String(e.title || f.type || "Workout").trim(), twice = name.match(/^(.+?):\s*(.+)$/)
  const sport = TYPES.find(x => x[1].test(f.type || "")) || TYPES.find(x => x[1].test(name))
  // With no planned time, the length of the event counts. A start at midnight is TrainingPeaks' placeholder.
  const start = e.startDate, long = Math.round((new Date(e.endDate) - start) / 60000)
  const lasts = !f.time && !e.isAllDay && start.getHours() + start.getMinutes() > 0 && long > 0 && long <= 720 ? long : 0
  return {
    d: dayOf(start), at: start.getTime(), did, text: words, min: minutesOf(f.time) || lasts || minutesOf(f.didTime),
    title: twice && twice[1].toLowerCase() === twice[2].toLowerCase() ? twice[1] : name,
    sport: sport ? sport[0] : "other", time: span(minutesOf(f.time) || (name.includes(span(lasts)) ? 0 : lasts)), took: span(minutesOf(f.didTime)),
    clock: start.getHours() + start.getMinutes() > 0 && !e.isAllDay ? start.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "",
    dist: (f.dist || "").replace(/^\d{4,}/, n => n.replace(/\B(?=(\d{3})+$)/g, ",")),
  }
}

async function findCalendar() {
  const all = await Calendar.forEvents()
  return all.find(c => c.identifier === settings.calendarId) || all.find(c => c.title === settings.calendarTitle) || null
}

// From Monday of this week to the end of next week. Reading the calendar is the slow part, so a tap takes the plan
// that the widget saved on this device at its last refresh, if that is less than 30 minutes old.
const PLAN = local(app.store + "-plan.json")
async function loadWorkouts(tapped) {
  if (!app.garmin) return readPlan(tapped)
  const [list, garmin] = await Promise.all([readPlan(tapped), loadGarmin(tapped)])
  return matched(list, garmin.list)
}
async function readPlan(tapped) {
  const from = mondayOf(TODAY)
  if (tapped) try {
    const p = JSON.parse(fm.readString(PLAN)), age = Date.now() - p.at
    if (p.v === 3 && p.id === settings.calendarId && p.from === from && age >= 0 && age < 30 * 60000) return p.list
  } catch (e) {}
  const calendar = await findCalendar()
  if (!calendar) throw new Error("Can't find your workout calendar. Run this script in Scriptable to pick it again.")
  const events = await CalendarEvent.between(dateOf(from), dateOf(from + 14), [calendar])
  const list = events.map(readEvent).filter(w => w && w.d >= from && w.d < from + 14).sort((a, b) => a.d - b.d || a.did - b.did || a.at - b.at)
  try { fm.writeString(PLAN, JSON.stringify({ v: 3, id: settings.calendarId, from, at: Date.now(), list })) } catch (e) {}
  return list
}

// ---------- Garmin, only in the version with app.garmin ----------
// Garmin's own Personal API. The key stays in the Keychain of this device and is sent only to Garmin.
const HOST = "https://personal.connectapi.garmin.com", KEY = "garmin_personal_api_key", TOKEN = "garmin_personal_api_token"
const DIARY = app.garmin ? local(app.store + "-garmin.json") : ""
async function callGarmin(path, auth, method = "GET") {
  const q = new Request(HOST + path)
  q.method = method
  q.timeoutInterval = 10
  q.headers = { Authorization: auth, Accept: "*/*" }
  const text = await q.loadString(), status = q.response.statusCode
  if (status >= 200 && status < 300) return text
  const e = new Error("Garmin answered " + status + ".")
  e.status = status
  throw e
}
async function garminToken(fresh) {
  if (!fresh && Keychain.contains(TOKEN)) {
    const saved = JSON.parse(Keychain.get(TOKEN))
    if (Date.now() - saved.at < 20 * 3600000) return saved.token
  }
  try {
    const token = (await callGarmin("/personalapitoken-service/personal-api/personal-api-key/token", "ApiKey " + Keychain.get(KEY), "POST")).trim()
    Keychain.set(TOKEN, JSON.stringify({ token, at: Date.now() }))
    return token
  } catch (e) {
    throw e.status === 401 || e.status === 403 ? new Error("Garmin didn't accept the key. Choose Garmin key in this script to replace it.") : e
  }
}
const garminSport = key => /transition|motor/.test(key) ? null : /swim/.test(key) ? "swim" : /cycling|biking|bike|cyclocross|bmx|(^|_)ride/.test(key) ? "bike" :
  /run/.test(key) ? "run" : /strength/.test(key) ? "lift" : /walk|hik/.test(key) ? "walk" : null
const isoOf = day => new Date(day * DAY).toISOString().slice(0, 10)

// This week's recorded activities. A tap takes what is saved, and a failed download never stops the widget.
async function loadGarmin(tapped, force) {
  const from = mondayOf(TODAY)
  let old = null
  try { old = JSON.parse(fm.readString(DIARY)) } catch (e) {}
  if (!old || old.from !== from) old = { from, at: 0, list: [] }
  if (!Keychain.contains(KEY)) return { ...old, list: [], error: "No Garmin key yet." }
  if (tapped || (!force && Date.now() - old.at < 10 * 60000)) return old
  try {
    // The parts of a triathlon come one by one, so that each counts for its own sport.
    const path = `/activitylist-service/activities/search/activities?start=0&limit=99&excludeChildren=false&startDate=${isoOf(from)}&endDate=${isoOf(TODAY)}`
    let text
    try { text = await callGarmin(path, "Bearer " + await garminToken(false)) } catch (e) {
      if (e.status !== 401) throw e
      text = await callGarmin(path, "Bearer " + await garminToken(true))
    }
    const raw = text ? JSON.parse(text) : [], parents = new Set(raw.map(a => a.parentId).filter(Boolean))
    const list = raw.filter(a => !parents.has(a.activityId) && a.duration > 0).map(a => {
      const m = String(a.startTimeLocal || "").match(/^(\d+)-(\d+)-(\d+)[ T](\d+):(\d+)/)
      return m && { d: Date.UTC(+m[1], m[2] - 1, +m[3]) / DAY, start: m[4] * 60 + +m[5], sec: a.duration, meters: a.distance > 0 ? a.distance : 0,
        sport: garminSport(String((a.activityType || {}).typeKey || "").toLowerCase()) }
    }).filter(a => a && a.sport).sort((a, b) => a.d - b.d || a.start - b.start)
    const now = { from, at: Date.now(), list }
    fm.writeString(DIARY, JSON.stringify(now))
    return now
  } catch (e) { return { ...old, error: e.message } }
}

const MILES = (() => { try { return /US|GB|LR/.test(Device.locale()) } catch (e) { return true } })()
const grouped = n => String(n).replace(/\B(?=(\d{3})+$)/g, ",")
function distanceOf(sport, meters) {
  if (!(meters > 0) || sport === "lift") return ""
  if (sport === "swim") return MILES ? grouped(Math.round(meters / 0.9144 / 5) * 5) + " yd" : grouped(Math.round(meters / 5) * 5) + " m"
  return (meters / (MILES ? 1609.344 : 1000)).toFixed(1) + (MILES ? " mi" : " km")
}
// Puts each recorded activity with the planned workout of the same day and sport.
function matched(list, diary) {
  const got = new Map()
  for (const d of new Set(diary.map(a => a.d))) for (const sport of new Set(diary.map(a => a.sport))) {
    const acts = diary.filter(a => a.d === d && a.sport === sport), plans = list.filter(w => w.d === d && w.sport === sport && !w.did)
    if (!acts.length || !plans.length) continue
    // 1 workout, recorded in parts: they count together. Several workouts: the closest lengths go together.
    if (plans.length === 1) { got.set(plans[0], acts); continue }
    const pairs = plans.flatMap(w => acts.map(a => ({ w, a, off: Math.abs(a.sec / 60 - w.min) }))).sort((x, y) => x.off - y.off), used = new Set()
    for (const { w, a } of pairs) if (!got.has(w) && !used.has(a)) { got.set(w, [a]); used.add(a) }
  }
  return list.map(w => {
    const acts = got.get(w)
    if (!acts) return w
    const sec = acts.reduce((n, a) => n + a.sec, 0), min = Math.round(sec / 60)
    // A recording of a few minutes, such as one started by mistake, does not count.
    if (min < Math.min(10, (w.min || 20) / 4)) return w
    return { ...w, auto: true, did: true, took: span(min), got: { min, dist: distanceOf(w.sport, acts.reduce((n, a) => n + a.meters, 0)) } }
  })
}

// A tap on the drawing of a workout checks it off, for calendars that do not say what is done. Kept on this device.
// A check that came from Garmin can be taken off in the same way.
const nameOf = w => w.d + "|" + w.title
const marked = list => list.map(w => {
  const mark = (settings.done || {})[nameOf(w)]
  if (w.auto) return mark === 0 ? { ...w, did: false, took: "", got: null, mine: true } : { ...w, mine: true }
  return !w.did && mark ? { ...w, did: true, mine: true } : w
})
function toggle(w) {
  if (!w || (w.did && !w.mine)) return
  const done = Object.fromEntries(Object.entries(settings.done || {}).filter(x => parseInt(x[0]) > TODAY - 30)), name = nameOf(w)
  if (w.auto) { if (w.did) done[name] = 0; else delete done[name] }
  else if (w.mine) delete done[name]
  else done[name] = 1
  settings.done = done
}

const race = () => {
  if (!settings.raceName || !settings.raceDay) return null
  const left = settings.raceDay - TODAY, whole = Math.max(1, settings.raceDay - (settings.raceSet || TODAY))
  return { left, day: settings.raceDay, name: settings.raceName, share: Math.min(1, Math.max(0, 1 - left / whole)),
    big: left > 0 ? String(left) : left === 0 ? "Today" : "Done", unit: left === 1 ? "day" : left > 0 ? "days" : "race",
    lead: left > 1 ? left + " days" : left === 1 ? "1 day" : left === 0 ? "Race day" : "Raced", rest: left > 0 ? "to " + settings.raceName : settings.raceName }
}

// ---------- Fitting the text ----------
// Letter widths of the iPhone's font, a little on the wide side, so that a line never needs more room than planned.
const wide = c => /[ilj.,:;'|!’]/.test(c) ? 0.29 : /[ frt()\[\]\-\/"“”]/.test(c) ? 0.38 : /[mwMW@%—]/.test(c) ? 0.92 :
  /[A-Z&+=<>~#]/.test(c) ? 0.72 : /[0-9]/.test(c) ? 0.65 : c < "\u0250" ? 0.56 : 1.05
const widthOf = (s, font) => [...s].reduce((n, c) => n + wide(c) * 0.94 * font, 0)   // 0.94: measured on an iPhone, with 3% to spare
const wraps = {}
function wrap(s, font, width) {
  const key = font + "|" + width + "|" + s
  return wraps[key] || (wraps[key] = wrapNow(s, font, width))
}
function wrapNow(s, font, width) {
  const lines = []
  let line = "", at = 0
  for (let word of s.split(" ")) {
    while (widthOf(word, font) > width) {
      const n = Math.max(1, Math.floor(width / font))
      if (line) lines.push(line)
      lines.push([...word].slice(0, n).join(""))
      word = [...word].slice(n).join(""); line = ""; at = 0
    }
    const add = widthOf(word, font) + (line ? 0.3 * font : 0)
    if (line && at + add > width) { lines.push(line); line = word; at = widthOf(word, font) }
    else { line = line ? line + " " + word : word; at += add }
  }
  return line ? [...lines, line] : lines
}
const lineOf = font => font * 1.2 + 0.4
const titleLines = (w, L) => Math.min(2, wrap(w.title, L.title, L.titleW).length)
const headOf = (w, L) => Math.max(36, titleLines(w, L) * lineOf(L.title) + 3 + lineOf(15))

// Pours a workout into columns, L.per to a page. Its head stands on top of each page.
function pour(w, font, L, h, keep) {
  const cols = []
  const open = () => {
    const top = cols.length % L.per === 0
    // The second column of an iPad stands beside the head, not under it.
    const left = h - (top ? headOf(w, L) + L.gap : 0) - (keep[cols.length % L.per] || 0)
    cols.push({ left, parts: [] })
    return cols[cols.length - 1]
  }
  let c = open(), gap = 0
  if (!w.text) {
    if (L.big && (w.time || w.dist)) { c.parts.push({ facts: w, gap: 0 }); c.left -= 64 }
    return cols
  }
  for (const s of w.text.split("\n")) {
    if (!s) { gap = L.tight ? 6 : 8; continue }
    const lines = wrap(s, font, L.colW - 8), tall = lines.length * lineOf(font)
    // A paragraph stays whole, unless it is longer than a page.
    if (c.parts.length && c.left < tall + gap && tall <= h - headOf(w, L) - L.gap) { c = open(); gap = 0 }
    let part = null
    for (const l of lines) {
      if (c.left < lineOf(font) + (part ? 0 : gap)) { c = open(); part = null; gap = 0 }
      if (part) part.s += " " + l
      else {
        part = { s: l, gap: c.parts.length ? gap : 0 }
        c.parts.push(part); c.left -= part.gap
      }
      c.left -= lineOf(font)
    }
    gap = L.tight ? 2 : 4
  }
  return cols
}

// ---------- Widget sizes, in points ----------
function widgetSize(family) {
  const s = Device.screenSize(), a = Math.round(Math.min(s.width, s.height)), b = Math.round(Math.max(s.width, s.height))
  let m, l, x                          // medium, large, and the wide extra large of an iPad
  if (Device.isPad()) {
    [m, l, x] = a >= 1000 ? [[378, 170], [378, 378], [795, 378]] : a >= 834 && b < 1150 ? [[327, 150], [327, 327], [682, 327]] :
      a >= 820 ? [[342, 155], [342, 342], [716, 342]] : a >= 810 ? [[320, 146], [320, 320], [669, 320]] : [[305, 141], [305, 305], [634, 305]]
  } else {
    [m, l] = b >= 926 ? [[364, 170], [364, 382]] : b >= 896 ? [[360, 169], [360, 379]] : b >= 844 ? [[338, 158], [338, 354]] :
      b >= 812 ? [[329, 155], [329, 345]] : b >= 736 ? [[348, 157], [348, 357]] : b >= 667 ? [[321, 148], [321, 324]] : [[292, 141], [292, 311]]
    x = l
  }
  const [w, h] = family === "small" ? [m[1], m[1]] : family === "medium" ? m : family === "extraLarge" ? x :
    family === "extraLargePortrait" ? [l[0], l[1] + m[1] + 18] : l
  return { w, h }
}

// ---------- Drawing ----------
const color = (hex, alpha = 1) => new Color(hex, alpha)
function put(stack, s, font, hex, lines) {
  const t = stack.addText(String(s))
  t.font = font
  t.textColor = color(hex)
  if (lines) t.lineLimit = lines
  t.minimumScaleFactor = 0.7
  return t
}
const drawn = {}   // each drawing is made once
function symbol(stack, name, size, hex) {
  const key = name + size
  if (!drawn[key]) {
    const sf = SFSymbol.named(name) || SFSymbol.named("stopwatch")
    sf.applyFont(Font.semiboldSystemFont(size))
    drawn[key] = sf.image
  }
  const i = stack.addImage(drawn[key])
  i.tintColor = color(hex)
  i.imageSize = new Size(Math.round(size * 1.25), Math.round(size * 1.25))
  i.applyFittingContentMode()
  return i
}
// A box of a fixed size with its content in the middle. A free spacer takes 8 points at least, so give the content's width when it is tight.
function middle(stack, w, h, fill, content) {
  const side = content ? Math.max(0, Math.floor((w - content) / 2)) : undefined
  const outer = stack.addStack()
  outer.size = new Size(w, h)
  outer.centerAlignContent()
  outer.addSpacer(side)
  fill(outer)
  outer.addSpacer(side)
  return outer
}
function column(stack, w, h) {
  const c = stack.addStack()
  c.layoutVertically()
  if (w) c.size = new Size(w, h || 0)
  return c
}
// One line that fills the width, with its content at the left.
function row(stack, fill) {
  const r = stack.addStack()
  r.centerAlignContent()
  fill(r)
  r.addSpacer()
  return r
}
// Buttons change the widget in place in Scriptable 1.8. In older versions a tap opens the workout in Scriptable.
function button(stack, label, id, day) {
  if (typeof stack.setAction === "function") stack.setAction(label, { id })
  else stack.url = URLScheme.forRunningScript() + "?view=" + day
}
function round(stack, name, label, id, day, plate) {
  const b = middle(stack, 32, 32, s => symbol(s, name, plate ? 13 : 15, plate ? INK : GRAY))
  if (plate) { b.backgroundColor = color(INK, 0.12); b.cornerRadius = 16 }
  button(b, label, id, day)
}
function sportIcon(stack, w, size, part = 0.47) {
  if (w.did) return middle(stack, size, size, s => symbol(s, "checkmark.circle.fill", size * 0.72, GREEN))
  const b = middle(stack, size, size, s => symbol(s, SPORTS[w.sport].icon, size * part, SPORTS[w.sport].color))
  b.backgroundColor = color(INK, 0.12)
  b.cornerRadius = size / 2
  return b
}
const facts = w => [w.time, w.dist].filter(Boolean).join(" · ")
// What Garmin recorded, beside the plan: "Done 34 of 35 min · 9.8 mi".
const beside = w => ["Done " + (w.min && w.min !== w.got.min ? w.got.min + " of " + w.min : w.got.min) + " min", w.got.dist].filter(Boolean).join(" · ")
const meta = (w, word) => w.got ? beside(w) : [word, w.did ? "Done" + (w.took ? " in " + w.took : "") : "", w.did ? "" : w.clock, w.did && w.took ? "" : facts(w)].filter(Boolean).join(" · ")

// Its drawing, as the button that checks it off.
function doneButton(stack, w) {
  const b = sportIcon(stack, w, 36)
  if ((!w.did || w.mine) && typeof b.setAction === "function") b.setAction(w.did ? "Mark not done" : "Mark done", { id: "done" })
}
function head(stack, w, word, title, lines) {
  doneButton(stack, w)
  stack.addSpacer(12)
  const words = column(stack)
  put(words, w.title, Font.boldSystemFont(title), INK, lines)
  words.addSpacer(3)
  put(words, word, Font.regularRoundedSystemFont(15), GRAY, 1)
}

// The race: the number of days with the race and its date beside it, smaller when a long workout needs the room.
const HEAD = 80, MINI = 60, RACE = 34
function raceBar(stack, r, w) {
  stack.addSpacer(4)
  const bar = stack.addStack()
  bar.size = new Size(0, 4)   // as wide as the widget really is
  bar.cornerRadius = 2
  bar.backgroundColor = color(INK, 0.16)
  const done = bar.addStack()
  done.size = new Size(Math.max(4, Math.round(w * r.share)), 4)
  done.cornerRadius = 2
  done.backgroundColor = color(INK)
  bar.addSpacer()
}
function raceHead(stack, r, w, mini) {
  row(stack, s => {
    put(s, r.left > 0 ? r.left : r.left ? "Raced" : "Today", Font.boldRoundedSystemFont(mini ? (r.left > 0 ? 36 : 28) : r.left > 0 ? 48 : 34), INK, 1)
    s.addSpacer(mini ? 10 : 12)
    const words = column(s), first = mini ? words.addStack() : words
    put(first, r.left > 1 ? "days until" : r.left === 1 ? "day until" : r.left ? "Race day was" : "is race day", Font.regularSystemFont(mini ? 13 : 15), GRAY, 1)
    if (mini) first.addSpacer(4)
    put(first, r.name, Font.semiboldSystemFont(mini ? 13 : 15), INK, 1)
    put(words, fullDate(r.day), Font.regularSystemFont(13), GRAY, 1)
  })
  raceBar(stack, r, w)
  stack.addSpacer(mini ? 9 : 14)
}
function raceLine(stack, r, w) {
  row(stack, s => {
    put(s, r.lead, Font.boldRoundedSystemFont(15), INK, 1)
    s.addSpacer(5)
    put(s, r.rest, Font.regularRoundedSystemFont(15), GRAY, 1)
  })
  raceBar(stack, r, w)
  stack.addSpacer(RACE - 23)
}

// The week that holds the shown day. Full: dates, and the minutes under each workout. Slim: letters and drawings only.
const WEEK = 76, SLIM = 39, HOURS = 32, FULL_FOOT = 10 + WEEK + 8 + HOURS, MID_FOOT = 10 + SLIM + 8 + HOURS, SLIM_FOOT = 10 + SLIM + 14
function plate(b, d, on) {
  if (on || d === TODAY) b.backgroundColor = color(INK, on ? 0.28 : 0.12)
}
function week(stack, v, w, slim, r) {
  const line = stack.addStack(), first = v.road ? mondayOf(TODAY) : mondayOf(v.day)
  const days = Array.from({ length: 7 }, (_, i) => v.all.filter(x => x.d === first + i)), none = days.every(x => !x.length)
  // A day with 2 workouts is a little wider. Free spacers between the days stretch the week to the edge.
  const wider = slim ? 0 : 10, pairs = days.filter(x => x.length === 2).length
  const cell = r ? Math.floor((w - 52) / 7) : Math.min(44, Math.floor((w - 48 - pairs * wider) / 7))
  line.topAlignContent()
  if (r) {
    const c = column(line, 44)
    put(c, r.big, Font.boldRoundedSystemFont(17), INK, 1)
    put(c, r.unit, Font.regularRoundedSystemFont(13), GRAY, 1)
    line.addSpacer(8)
  }
  days.forEach((list, i) => {
    const d = first + i, on = d === v.day, bold = on || d === TODAY, wide = cell + (list.length === 2 ? wider : 0)
    // No fixed height and no free spacer in it: iOS cuts off what stands over a fixed height.
    if (i && !r) line.addSpacer()
    const c = column(line, wide)
    const size13 = v.big ? 15 : 13, high = v.big ? 20 : 18, icon = v.big ? 16 : 14
    const letter = s => put(s, "MTWTFSS"[i], bold ? Font.boldSystemFont(size13) : Font.regularSystemFont(size13), bold ? INK : GRAY, 1)
    if (slim) {
      const pillW = v.big ? 38 : 32
      middle(c, wide, high, s => {
        const pill = middle(s, pillW, high, letter)
        pill.cornerRadius = high / 2
        plate(pill, d, on)
      }, pillW)
      c.addSpacer(2)
      middle(c, wide, high + (v.big ? 0 : 1), s => {
        if (!list.length) return v.road && !none && d >= TODAY ? put(s, "Rest", Font.regularSystemFont(size13), d === TODAY ? INK : GRAY, 1) : dash(s)
        for (const x of list.length > 2 ? list.slice(0, 1) : list) sign(s, x, icon)
        if (list.length > 2) put(s, "+" + (list.length - 1), Font.regularSystemFont(11), GRAY, 1)
      }, list.length > 2 ? 34 : list.length ? list.length * Math.round(icon * 1.25) : v.road && !none && d >= TODAY ? (v.big ? 32 : 28) : 10)
    } else {
      const size = Math.min(40, cell)
      middle(c, wide, 37, s => {
        const box = column(s, size)
        box.cornerRadius = 10
        plate(box, d, on)
        middle(box, size, 19, t => put(t, dateOf(d).getDate(), Font.semiboldRoundedSystemFont(15), bold ? INK : GRAY, 1), 20)
        middle(box, size, 18, letter, 14)
      }, size)
      c.addSpacer(2)
      if (!list.length) middle(c, wide, 20, s => { if (none || d < TODAY) dash(s); else put(s, "Rest", Font.regularSystemFont(13), GRAY, 1) }, none || d < TODAY ? 10 : 28)
      else {
        const many = list.length > 2, shown = many ? list.slice(0, 1) : list, part = many ? 22 : shown.length === 2 ? Math.floor(wide / 2) : wide
        middle(c, wide, 37, s => {
          for (const x of shown) {
            const one = column(s, part), min = many ? list.reduce((n, y) => n + (y.got || y).min, 0) : (x.got || x).min
            middle(one, part, 21, t => sign(t, x, 16), 20)
            middle(one, part, 16, t => { if (min) put(t, min, Font.mediumRoundedSystemFont(13), list.every(y => y.did) || (!many && x.did) ? GREEN : INK, 1) }, min > 99 ? 25 : 17)
          }
          if (many) put(s, "+" + (list.length - 1), Font.regularSystemFont(11), GRAY, 1)
        }, many ? 36 : part * shown.length)
      }
    }
    if (v.road) button(c, "Show " + LONG[i], "road:" + d, d)
    else if (list.length) button(c, "Show " + LONG[i], "day:" + d, d)
  })
}
const sign = (s, x, size) => symbol(s, x.did ? "checkmark.circle.fill" : SPORTS[x.sport].icon, size, x.did ? GREEN : SPORTS[x.sport].color)
function dash(s) {
  const d = s.addStack()
  d.size = new Size(10, 2); d.cornerRadius = 1; d.backgroundColor = color(INK, 0.16)
}

// How much of that week is done, by planned time: a bar for each sport, longer for more time. Slim: the bars alone.
function hours(stack, v, w, slim) {
  const first = mondayOf(v.day), all = v.all.filter(x => x.d >= first && x.d < first + 7)
  const sum = (k, did) => all.filter(x => (!k || x.sport === k) && (!did || x.did)).reduce((n, x) => n + x.min, 0)
  const parts = Object.keys(SPORTS).map(k => ({ k, min: sum(k), done: sum(k, true) })).filter(p => p.min), total = sum(), done = sum("", true)
  const line = stack.addStack(), side = slim || !total ? 0 : 44, gap = slim ? 3 : 6, high = slim ? 5 : 6, n = parts.length
  line.centerAlignContent()
  if (side) {
    const c = column(line, side), next = first > TODAY, share = !done ? 0 : done >= total ? 100 : Math.min(99, Math.max(1, Math.round(done / total * 100)))
    for (const word of next ? ["Next", "week"] : [share + "%", "done"]) put(c, word, Font.semiboldRoundedSystemFont(13), INK, 1)
  }
  const room = w - side - gap * Math.max(0, n - 1), least = n ? Math.min(slim ? 6 : 58, room / n) : 0
  const track = (s, hex, alpha) => {
    const b = s.addStack()
    b.size = new Size(0, high); b.cornerRadius = high / 2; b.backgroundColor = color(hex, alpha)
    return b
  }
  if (!n) return track(line, INK, 0.16).addSpacer()
  parts.forEach((p, i) => {
    const long = Math.floor(least + (room - least * n) * p.min / total), time = Number((p.min / 60).toFixed(p.min < 600 ? 1 : 0))
    if (i) line.addSpacer(gap)
    const c = column(line, i < n - 1 ? long : 0)   // the last one goes on to the edge
    if (!slim) {
      row(c, s => {
        symbol(s, SPORTS[p.k].icon, 14, SPORTS[p.k].color)
        s.addSpacer(3)
        put(s, least < 56 ? time : time + " h", Font.mediumRoundedSystemFont(13), INK, 1)
      })
      c.addSpacer(4)
    }
    const hex = SPORTS[p.k].color, b = track(c, hex, p.done >= p.min ? 1 : 0.28)
    if (p.done && p.done < p.min) {
      const f = b.addStack()
      f.size = new Size(Math.max(high, Math.round(long * p.done / p.min)), high); f.cornerRadius = high / 2; f.backgroundColor = color(hex)
    }
    b.addSpacer()
  })
}
function foot(stack, v, w, P) {
  if (!P.week) return
  const slim = P.week === "slim"
  week(stack, v, w, slim, P.race === "cell" ? P.r : null)
  if (!P.bars) return
  stack.addSpacer(8)
  hours(stack, v, w, P.bars === "slim")
}

function drawBody(stack, c, font, L) {
  for (const p of c.parts) {
    if (p.gap) stack.addSpacer(p.gap)
    if (p.facts) row(stack, s => {
      for (const [value, name] of p.facts.got ? [[p.facts.took, "done"], [p.facts.got.dist, "distance"]] : [[p.facts.time, "planned"], [p.facts.dist, "distance"]]) if (value) {
        const box = column(s)
        put(box, value, Font.boldRoundedSystemFont(34), INK, 1)
        put(box, name, Font.regularRoundedSystemFont(15), GRAY, 1)
        s.addSpacer(24)
      }
    })
    else row(stack, s => put(s, p.s, Font.regularSystemFont(font), INK))
  }
}

function frame() {
  const w = new ListWidget()
  const g = new LinearGradient()
  g.colors = [color("#1F1F1F"), color("#0D0D0D")]
  g.locations = [0, 1]
  w.backgroundGradient = g
  w.setPadding(16, 16, 16, 16)
  w.url = URLScheme.forRunningScript() + "?view=" + TODAY
  w.refreshAfterDate = new Date(Math.min(Date.now() + 30 * 60000, dateOf(TODAY + 1).getTime() + 60000))
  return w
}
function message(title, words) {
  const w = frame()
  put(w, title, Font.boldSystemFont(17), INK)
  w.addSpacer(6)
  put(w, words, Font.regularSystemFont(13), GRAY)
  return w
}

// What this widget shows: its day, 1 workout of that day, and the page of a long one. Each size keeps its own. A new day starts afresh.
function viewOf(all, key, start) {
  const saved = (settings.picks || {})[key], fresh = saved && saved.on === TODAY && !(saved.until < Date.now()) ? saved : {}
  const day = fresh.d !== undefined && (fresh.d === start || all.some(w => w.d === fresh.d)) ? fresh.d : start
  const list = all.filter(w => w.d === day), open = list.findIndex(w => !w.did)
  // With nothing picked: the first workout of the day that is not done yet.
  const i = Math.max(0, Math.min(fresh.i === undefined ? open : fresh.i, list.length - 1))
  return { all, day, start, list, i, one: list[i] || null, page: fresh.p || 0, next: all.filter(w => w.d > day) }
}
function pick(key, d, i, p, until) {
  settings.picks = { ...settings.picks, [key]: { on: TODAY, d, i, p, until } }
  save()
}
function act(id, v, key, pages) {
  const more = v.i < v.list.length - 1
  if (id === "today") pick(key, v.start, undefined, 0)
  // It stays in its place for 5 minutes, so that the tap can be taken back there.
  else if (id === "done") { toggle(v.one); pick(key, v.day, v.i, v.page, v.day === v.start ? Date.now() + 5 * 60000 : undefined) }
  // Medium in My Workout: each workout has its own check, and a second tap on a day goes back.
  else if (id.startsWith("done:")) { toggle(v.list[Number(id.slice(5))]); pick(key, v.day, undefined, 0, v.day === v.start ? Date.now() + 5 * 60000 : undefined) }
  else if (id.startsWith("road:")) { const d = Number(id.slice(5)); pick(key, d === v.day ? v.start : d, undefined, 0) }
  // A tap on the day that is already shown goes back to its first workout, also when that one is done.
  else if (id.startsWith("day:")) pick(key, Number(id.slice(4)), Number(id.slice(4)) === v.day ? 0 : undefined, 0)
  // The wide button: the pages of this workout, then the other workouts of the day, and round again.
  else if (id === "page") v.page < pages - 1 ? pick(key, v.day, v.i, v.page + 1) : pick(key, v.day, more ? v.i + 1 : 0, 0)
  // The arrow: the next workout, on this day or a later one, and after the last one back to the start. Medium and large have no wide button, so they show the pages first.
  else if (id === "next") {
    if (/^(medium|large)/.test(key) && v.page < pages - 1) pick(key, v.day, v.i, v.page + 1)
    else if (more) pick(key, v.day, v.i + 1, 0)
    else pick(key, v.next.length ? v.next[0].d : v.start, undefined, 0)
  }
}

// Decides the letters, the pages, and how much room the race and the week get. The coach's text always comes first.
function plan(v, family, r) {
  const size = widgetSize(family), W = size.w - 32, H = size.h - 32, two = family === "extraLarge", low = family === "large", medium = family === "medium"
  const L = { per: two ? 2 : 1, colW: two ? Math.floor((W - 32) / 2) : W, big: !medium, gap: medium ? 7 : 10, title: medium ? 17 : 20 }
  // The buttons beside the title: in large the arrow also counts the pages of the day.
  L.titleW = L.colW - 48 - (low ? (v.day === v.start ? 66 : 106) : 80)
  if (L.title === 20 && v.one && titleLines(v.one, L) > 1) L.title = 17
  const base = { W, H, L, two, medium, r, race: "", week: "", bars: "", pages: 1 }
  const full = { race: r ? "big" : "", week: "full", bars: "full" }, small = race => ({ race: r ? race : "", week: "slim", bars: "slim" }), mid = race => ({ race: r ? race : "", week: "slim", bars: "full" })
  if (!v.one) return { ...base, cols: [], ...(medium ? small("cell") : full) }
  // The same picture with a little less air.
  const tight = { ...L, tight: true, gap: 8, title: 17 }
  const fit = (fonts, h, keep, more, per = L.per, letters = L) => {
    for (const font of fonts) { const cols = pour(v.one, font, { ...letters, per }, h, keep); if (cols.length <= per) return { ...base, font, cols, ...more } }
    return null
  }
  const other = v.list.length > 1 && !medium && !low ? 48 : 0   // the room of the button to the other workouts of the day
  const big = r ? HEAD : 0, mini = r ? MINI : 0, line = r ? RACE : 0, smaller = { ...full, race: r ? "mini" : "" }
  if (two) {
    // The workout at the left, the race and the week at the right. A long workout goes on between those two.
    const right = big + FULL_FOOT, got = fit([17, 15], H, [other], full, 1) || fit([17, 15], H, [other, right], full)
    if (got) return got
    const cols = pour(v.one, 15, L, H, [48, right])
    return { ...base, font: 15, cols, pages: Math.ceil(cols.length / 2), ...full }
  }
  if (!medium) {
    // Large letters matter more than a large header. The race, the week and its progress stay on each page: a longer text gets more pages.
    const short = H < 300, least = short ? SLIM_FOOT : MID_FOOT, less = short ? small("mini") : mid("mini"), first = low && v.list.length > 1 ? [] : [[[17], big, FULL_FOOT, full]]
    const tries = [...first, [[17], mini, FULL_FOOT, smaller], ...(first.length ? [[[15], big, FULL_FOOT, full]] : []), [[15], mini, FULL_FOOT, smaller], [[15], mini, FULL_FOOT, { ...smaller, L: tight }],
      [[17, 15], mini, least, less], [[15], mini, least, { ...less, L: tight }],
      // In extra large a whole workout on 1 page matters more than the numbers in the bars.
      ...(low ? [] : [[[15], mini, SLIM_FOOT, small("mini")], [[15], mini, SLIM_FOOT, { ...small("mini"), L: tight }]])]
    let got = null
    for (const [fonts, top, below, more] of tries) if (!got) got = fit(fonts, H - top - (other && more.L ? 40 : other), [below], more, 1, more.L || L)
    if (got) return got
    const cols = pour(v.one, 15, tight, H - mini - least - (low ? 0 : 40), [0])
    return { ...base, font: 15, cols, pages: cols.length, ...less, L: tight }
  }
  const alone = fit([15, 13], H, [0], {})
  if (alone) {
    const left = alone.cols[0].left
    return left > SLIM_FOOT - 4 ? { ...alone, ...small("cell") } : left > SLIM + 6 ? { ...alone, ...small("cell"), bars: "" } : alone
  }
  const cols = pour(v.one, 13, L, H, [0])
  return { ...base, font: 13, cols, pages: cols.length }
}

function drawTop(w, v, P, page, step, steps) {
  const top = w.addStack(), one = v.one
  top.topAlignContent()
  if (one) {
    const bare = P.cols[page * P.L.per].parts.some(p => p.facts)
    const word = bare && !one.got ? [sayDay(v.day) + (v.day > TODAY + 1 ? ", " + dateText(v.day) : ""), one.did ? meta(one, "") : one.clock].filter(Boolean).join(" · ") : meta(one, sayDay(v.day, SHORT)) + (P.medium && v.list.length > 1 ? ` · ${v.i + 1} of ${v.list.length}` : "")
    const box = top.addStack()
    box.centerAlignContent()
    head(box, one, word, P.L.title, titleLines(one, P.L))
  } else {
    const box = top.addStack()
    box.centerAlignContent()
    const icon = middle(box, 36, 36, s => symbol(s, "calendar", 17, GRAY))
    icon.backgroundColor = color(INK, 0.12); icon.cornerRadius = 18
    box.addSpacer(12)
    const words = column(box)
    put(words, "Nothing planned", Font.boldSystemFont(17), INK, 1)
    words.addSpacer(3)
    put(words, sayDay(v.day) + ", " + dateText(v.day), Font.regularRoundedSystemFont(15), GRAY, 1)
  }
  top.addSpacer()
  if (steps > 1) {
    const b = middle(top, 58, 32, s => {
      put(s, step + "/" + steps, Font.semiboldRoundedSystemFont(13), INK, 1)
      s.addSpacer(4)
      symbol(s, "chevron.right", 12, INK)
    }, 40)
    b.backgroundColor = color(INK, 0.12)
    b.cornerRadius = 16
    button(b, "Next", "next", v.day)
  } else if (v.next.length || v.day !== v.start || v.i < v.list.length - 1 || (P.medium && P.pages > 1)) round(top, "chevron.right", "Next workout", "next", v.day, true)
  if (v.day !== v.start) { top.addSpacer(8); round(top, "arrow.uturn.backward", "Back", "today", v.start, false) }
}
// Goes on to the next page of a long workout, or to the other workouts of the day.
function pageButton(stack, page, pages, v, high = 36) {
  const last = v.i === v.list.length - 1
  const words = page < pages - 1 || v.list.length < 2 ? `Page ${page + 1} of ${pages}` : last ? "Back to " + v.list[0].title : "Next: " + v.list[v.i + 1].title
  const b = middle(stack, 0, high, s => {
    put(s, words, Font.semiboldSystemFont(15), INK, 1)
    s.addSpacer(6)
    symbol(s, "chevron.right", 11, INK)
  })
  b.backgroundColor = color(INK, 0.12)
  b.cornerRadius = high / 2
  button(b, words, "page", v.day)
}

function drawSmall(v) {
  const w = frame(), one = v.one, top = w.addStack()
  top.centerAlignContent()
  if (one) doneButton(top, one)
  else symbol(top, "calendar", 24, GRAY)
  if (v.list.length > 1) { top.addSpacer(8); put(top, `${v.i + 1} of ${v.list.length}`, Font.regularRoundedSystemFont(15), GRAY, 1) }
  top.addSpacer()
  if (v.next.length || v.day !== v.start || v.i < v.list.length - 1) round(top, "chevron.right", "Next workout", "next", v.day, true)
  w.addSpacer()
  put(w, one ? one.title : "Nothing planned", Font.boldSystemFont(17), INK, 2)
  w.addSpacer(3)
  put(w, one ? [v.day === TODAY ? "" : SHORT[(v.day + 3) % 7], one.did ? "Done" : one.time || one.dist || one.clock || "Today"].filter(Boolean).join(" · ") : sayDay(v.day), Font.regularRoundedSystemFont(15), GRAY, 1)
  return w
}

// ---------- Medium in My Workout: the countdown, the day's workouts, the week, and a slim line for each sport ----------
// The length that a title names, such as "35 min". A long title gives it to the line below.
const LENGTH = /,?\s*\b(?:\d+\s*min\b|\d+:\d\d\b|\d+(?:\.\d+)?\s*(?:h|hrs?|hours?)\b)/i
const brief = title => title.replace(LENGTH, "").replace(/\(\s*,?\s*/, "(").replace(/\s*\(\)/, "").trim() || title
const weekShare = v => {
  const all = v.all.filter(x => x.d >= mondayOf(TODAY) && x.d < mondayOf(TODAY) + 7), sum = list => list.reduce((n, x) => n + x.min, 0), total = sum(all), done = sum(all.filter(x => x.did))
  return !done ? 0 : done >= total ? 100 : Math.min(99, Math.max(1, Math.round(done / total * 100)))
}
// Text that may shrink also shrinks when iOS offers it less height, so only text that is too wide may do so.
function fitted(stack, s, font, size, hex, width, lines = 1) {
  const t = put(stack, s, font, hex, lines)
  t.minimumScaleFactor = wrap(String(s), size, width).length <= lines ? 1 : 0.7
  return t
}
function roadRow(stack, v, i, one, more, width) {
  const w = v.list[i], soon = v.day === TODAY + 1 && !one, long = w.title.length > 22 && !one && !soon, title = long ? brief(w.title) : w.title, D = v.big ? 36 : 32
  const time = long && title !== w.title ? span(w.min) : w.time, big = v.big ? (one ? 17 : 15) : one ? 15 : 13, less = v.big ? 14 : 13
  const words = w.got ? [(w.min && w.min !== w.got.min ? w.got.min + " of " + w.min : w.got.min) + " min", w.got.dist] : [w.clock, w.did && w.took ? w.took : time, w.clock || w.did ? "" : w.dist]
  // Tomorrow is named in full, so that it isn't taken for today.
  const day = one || v.day === TODAY ? "" : soon ? "Tomorrow" : SHORT[(v.day + 3) % 7]
  if (soon && !w.got && w.clock) words.length = 1
  row(stack, s => {
    const b = w.did ? middle(s, D, D, t => symbol(t, "checkmark.circle.fill", D * 0.8, GREEN), D) : sportIcon(s, w, D, 0.56)
    if ((!w.did || w.mine) && typeof b.setAction === "function") b.setAction(w.did ? "Mark not done" : "Mark done", { id: "done:" + i })
    s.addSpacer(8)
    const c = column(s), room = width - D - 8
    fitted(c, title, Font.semiboldSystemFont(big), big, w.did ? GREEN : INK, room, one ? 2 : 1)
    c.addSpacer(1)
    fitted(c, [day, ...words, more ? "+" + more : ""].filter(Boolean).join(" · ") || SPORTS[w.sport].name, Font.regularRoundedSystemFont(less), less, GRAY, room)
  })
}
// A part for each sport, longer for more time, with the sport's drawing in the middle of its part.
function roadLine(stack, v, w) {
  const all = v.all.filter(x => x.d >= mondayOf(TODAY) && x.d < mondayOf(TODAY) + 7), sum = (k, did) => all.filter(x => x.sport === k && (!did || x.did)).reduce((n, x) => n + x.min, 0)
  const parts = Object.keys(SPORTS).map(k => ({ k, min: sum(k), done: sum(k, true) })).filter(p => p.min), total = parts.reduce((n, p) => n + p.min, 0)
  const line = stack.addStack(), room = w - 3 * Math.max(0, parts.length - 1), PATCH = 24
  line.centerAlignContent()
  const track = (s, wide, hex, alpha, fill) => {
    const b = s.addStack()
    b.size = new Size(wide, 5); b.cornerRadius = 2.5; b.backgroundColor = color(hex, alpha)
    if (fill > 0) { const f = b.addStack(); f.size = new Size(Math.max(5, Math.round(fill)), 5); f.cornerRadius = 2.5; f.backgroundColor = color(hex) }
    b.addSpacer(wide && wide - fill < 8 ? 0 : undefined)
  }
  if (!parts.length) return track(line, 0, INK, 0.16, 0)
  parts.forEach((p, i) => {
    const last = i === parts.length - 1, long = Math.max(6, Math.floor(room * p.min / total)), hex = SPORTS[p.k].color, whole = p.done >= p.min
    if (i) line.addSpacer(3)
    const s = line.addStack()
    s.centerAlignContent()
    // The last part goes on to the edge. The largest iPhones have 2 widths of widget, so it counts with the middle of both.
    const real = long + (last && w >= 332 ? 12 : 0), fill = real * p.done / p.min
    if (long < 60) return track(s, last ? 0 : long, hex, whole ? 1 : 0.28, whole ? 0 : fill)
    const half = Math.floor((real - PATCH) / 2), at = last ? 0 : Math.floor((long - PATCH) / 2)
    const a = Math.min(fill, half), b = fill - half - PATCH
    track(s, at, hex, whole || fill >= half ? 1 : 0.28, whole || fill >= half ? 0 : a)
    middle(s, PATCH, 15, t => symbol(t, SPORTS[p.k].icon, v.big ? 12 : 11, hex), v.big ? 15 : 14)
    track(s, last ? 0 : long - PATCH - at, hex, whole ? 1 : 0.28, whole || b <= 0 ? 0 : b)
  })
}
function drawRoad(v, r) {
  const w = frame(), size = widgetSize("medium"), W = size.w - 32, H = size.h - 22, n = v.list.length
  // The largest iPhones get the larger letters. big: 82 + 8 + 42 + 15 points.
  const big = H >= 147, high = big ? 82 : 70, side = big ? 124 : 118, width = W - side - 8, F = big ? 15 : 13, C = big ? 14 : 13
  w.url = URLScheme.forRunningScript() + "?view=" + v.day
  w.setPadding(12, 16, 10, 16)
  v = { ...v, road: true, big }
  const top = w.addStack(), left = column(top, side, high), name = r ? r.name.replace(/^ironman\s+(?=\S)/i, "") : ""
  top.topAlignContent()
  // No spacer in here: with one, iOS makes the number smaller.
  put(left, !r ? weekShare(v) + "%" : r.left > 0 ? r.left : r.left ? "Raced" : "Today", Font.boldRoundedSystemFont(r && r.left <= 0 ? 34 : big ? 54 : 44), INK, 1).minimumScaleFactor = !r || r.left > 999 ? 0.7 : 1
  fitted(left, !r ? "of this week done" : r.left > 1 ? "days to " + name : r.left === 1 ? "day to " + name : r.left ? name : "is " + name, Font.regularSystemFont(C), C, GRAY, side)
  top.addSpacer(8)
  const right = column(top), say = v.day === TODAY || v.day === TODAY + 1 ? sayDay(v.day) : sayDay(v.day) + ", " + dateText(v.day)
  right.size = new Size(0, high)
  if (n > 1) {
    // Of 3 or more, the 2 that come next.
    const from = Math.min(Math.max(0, v.list.findIndex(x => !x.did)), n - 2)
    roadRow(right, v, from, false, 0, width)
    right.addSpacer(big ? 8 : 4)
    roadRow(right, v, from + 1, false, n - 2, width)
  } else {
    row(right, s => fitted(s, say, Font.regularSystemFont(F), F, GRAY, width))
    right.addSpacer(2)
    if (n) roadRow(right, v, 0, true, 0, width)
    else {
      const next = v.next[0], over = v.day < TODAY
      row(right, s => fitted(s, over || !v.all.some(x => mondayOf(x.d) === mondayOf(v.day)) ? "Nothing planned" : "Rest", Font.semiboldSystemFont(big ? 20 : 17), big ? 20 : 17, INK, width))
      if (next && v.day >= TODAY) { right.addSpacer(2); row(right, s => fitted(s, "Next: " + SPORTS[next.sport].name + ", " + (next.d === TODAY + 1 ? "tomorrow" : next.d < TODAY + 7 ? sayDay(next.d) : dateText(next.d)), Font.regularSystemFont(F), F, GRAY, width)) }
    }
    right.addSpacer()
  }
  // On a small iPhone each point counts: a free spacer takes 8 at least.
  if (H >= 132 || H < 126) w.addSpacer()
  else w.addSpacer(2)
  week(w, v, W, true)
  if (H >= 126) roadLine(w, v, W)
  return w
}

function drawWidget(v, family, r) {
  if (family === "medium" && app.garmin) return drawRoad(v, r)
  if (family === "small") return drawSmall(v)
  const P = plan(v, family, r), page = Math.min(v.page, P.pages - 1), w = frame()
  w.url = URLScheme.forRunningScript() + "?view=" + v.day
  const shown = P.cols.slice(page * P.L.per, page * P.L.per + P.L.per)
  if (P.two) {
    const s = w.addStack(), a = column(s, P.L.colW, P.H)
    s.topAlignContent()
    s.addSpacer(32)
    const b = column(s, P.L.colW, P.H)
    drawTop(a, v, P, page)
    a.addSpacer(P.L.gap)
    if (shown[0]) drawBody(a, shown[0], P.font, P.L)
    a.addSpacer()
    if (P.pages > 1 || v.list.length > 1) pageButton(a, page, P.pages, v)
    if (P.race) raceHead(b, r, P.L.colW)
    if (shown[1]) drawBody(b, shown[1], P.font, P.L)
    b.addSpacer()
    foot(b, v, P.L.colW, P)
    return w
  }
  // A page of a long workout with room to spare gets the whole week section.
  if (P.pages > 1 && !P.medium) {
    const room = shown[0].left + (P.bars === "slim" ? SLIM_FOOT : MID_FOOT)
    if (room >= FULL_FOOT) { P.week = "full"; P.bars = "full" }
    else if (room >= MID_FOOT) P.bars = "full"
  }
  if (P.race === "big" || P.race === "mini") raceHead(w, r, P.W, P.race === "mini")
  if (P.race === "line") raceLine(w, r, P.W)
  // Large: the pages of all workouts of the day are counted together.
  const counts = family === "large" ? v.list.map((one, i) => i === v.i ? P.pages : plan({ ...v, one, i }, family, r).pages) : []
  drawTop(w, v, P, page, counts.slice(0, v.i).reduce((n, x) => n + x, 0) + page + 1, counts.reduce((n, x) => n + x, 0))
  w.addSpacer(P.L.gap)
  if (shown[0]) drawBody(w, shown[0], P.font, P.L)
  w.addSpacer()
  if ((P.pages > 1 || v.list.length > 1) && !P.medium && family !== "large") { pageButton(w, page, P.pages, v, P.L.tight ? 32 : 36); if (P.week) w.addSpacer(P.L.tight ? 8 : 12) }
  if (P.pages > 1 && P.medium && shown[0].left > 18) put(w, `Page ${page + 1} of ${P.pages}`, Font.regularRoundedSystemFont(13), GRAY, 1)
  foot(w, v, P.W, P)
  return w
}

async function build(family, parameter, action) {
  if (!settings.calendarId) return message("Set up your widget", "Open Scriptable and run this script once.")
  try {
    const all = await loadWorkouts(!!action), asked = /tomorrow/i.test(parameter), key = family + (asked ? "+1" : ""), r = race()
    // Medium in My Workout: from 7 PM tomorrow takes the place of today, once all of today is done.
    const mine = marked(all).filter(w => w.d === TODAY), over = family === "medium" && app.garmin && new Date().getHours() >= 19 && mine.length && mine.every(w => w.did)
    const start = asked || over ? TODAY + 1 : TODAY
    let v = viewOf(marked(all), key, start)
    if (action) {
      // The number of pages counts for 2 taps only.
      const paged = action === "page" || (action === "next" && (family === "medium" || family === "large"))
      act(action, v, key, paged ? plan(v, family, r).pages : 1)
      v = viewOf(marked(all), key, start)
    }
    const w = drawWidget(v, family, r)
    if (/^done/.test(action || "") && v.day <= start) w.refreshAfterDate = new Date(Date.now() + 5 * 60000 + 5000)
    return w
  } catch (e) {
    return message("No workout now", e.message)
  }
}

function drawLockScreen(all, family) {
  const w = new ListWidget(), one = all.find(x => x.d === TODAY)
  const text = one ? one.title : "Nothing planned"
  if (family === "accessoryRectangular") {
    w.addText(text).font = Font.semiboldSystemFont(15)
    w.addText(one ? (one.did ? "Done" : facts(one) || "Today") : "Today").font = Font.regularSystemFont(14)
  } else if (family === "accessoryCircular") {
    const r = race(), a = w.addText(r ? r.big : one ? SPORTS[one.sport].name : "Rest"), b = w.addText(r ? r.unit : "today")
    a.font = Font.boldRoundedSystemFont(20); a.minimumScaleFactor = 0.5; a.lineLimit = 1; a.centerAlignText()
    b.font = Font.regularSystemFont(11); b.centerAlignText()
  } else w.addText(one ? SPORTS[one.sport].name + (one.did ? " done" : one.time ? " " + one.time : " today") : "No workout today")
  return w
}

// ---------- The full workout, in Scriptable ----------
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
function page(all, day) {
  const r = race(), first = mondayOf(TODAY), known = day >= first && day < first + 14 ? day : TODAY
  const dot = w => `<i style="background:${w.did ? GREEN : SPORTS[w.sport].color}"></i>`
  const days = Array.from({ length: 14 }, (_, i) => first + i)
  const chips = days.map(d => `<button data-d="${d}" aria-label="${LONG[(d + 3) % 7]} ${dateText(d)}"><b>${SHORT[(d + 3) % 7]}</b><span>${dateOf(d).getDate()}</span><em>${all.filter(w => w.d === d).map(dot).join("")}</em></button>`).join("")
  const views = days.map(d => {
    const list = all.filter(w => w.d === d)
    return `<section data-d="${d}" hidden><p class="day">${sayDay(d)}, ${dateText(d)}</p>` + (list.length ? list.map(w =>
      `<article><h1>${dot(w)}${esc(w.title)}</h1><p class="meta">${esc(meta(w, "") || SPORTS[w.sport].name)}</p><div class="text">${esc(w.text)}</div></article>`).join("") : "<h1>Nothing planned</h1>") + "</section>"
  }).join("")
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#0d0d0d;color:#fff;font:19px/1.45 -apple-system,system-ui,sans-serif;padding:20px 20px 60px}
.race{color:${GRAY};margin:0 0 8px;font-family:ui-rounded,-apple-system}.race b{color:#fff}.bar{height:4px;border-radius:2px;background:#333;margin-bottom:20px;overflow:hidden}.bar div{height:100%;background:#fff}
nav{display:flex;gap:6px;overflow-x:auto;margin:0 -20px 20px;padding:0 20px}nav button{flex:0 0 50px;border:0;border-radius:14px;padding:8px 0;background:#1f1f1f;color:${GRAY};font:13px -apple-system}
nav span{display:block;font-size:18px;color:#fff;margin:2px 0}nav em{display:flex;gap:3px;height:8px;justify-content:center}nav button[aria-pressed=true]{background:#4a4a4c;color:#fff}
i{display:inline-block;width:8px;height:8px;border-radius:4px}h1{font-size:28px;line-height:1.15;margin:0}h1 i{width:14px;height:14px;border-radius:7px;margin-right:10px}
.day,.meta{color:${GRAY};margin:0 0 8px;font-family:ui-rounded,-apple-system}.meta{margin:6px 0 16px}.text{white-space:pre-line;overflow-wrap:anywhere}article{margin-bottom:36px}</style></head><body>
${r ? `<p class="race"><b>${r.lead}</b> ${esc(r.rest)}</p><div class="bar"><div style="width:${Math.max(1, r.share * 100)}%"></div></div>` : ""}<nav>${chips}</nav>${views}
<script>const show=d=>{document.querySelectorAll("section").forEach(s=>s.hidden=s.dataset.d!==d);document.querySelectorAll("nav button").forEach(b=>{const on=b.dataset.d===d;b.setAttribute("aria-pressed",on);if(on)b.parentNode.scrollLeft=b.offsetLeft-120})};
document.querySelector("nav").addEventListener("click",e=>{const b=e.target.closest("button");if(b)show(b.dataset.d)});show("${known}")</script></body></html>`
}

// ---------- Setup, in Scriptable ----------
async function tell(title, words) {
  const a = new Alert()
  a.title = title
  a.message = words
  a.addAction("OK")
  await a.present()
}
async function chooseCalendar() {
  let all
  try { all = await Calendar.forEvents() } catch (e) {
    await tell("Calendar access is off", "On this device, open Settings, then Apps, then Scriptable, and allow full access to Calendars. Then run this script again.")
    return false
  }
  const likely = c => /training\s*peaks/i.test(c.title) ? 0 : /workout|training/i.test(c.title) ? 1 : 2
  all = all.map((c, i) => [c, i]).sort((x, y) => likely(x[0]) - likely(y[0]) || x[1] - y[1]).map(x => x[0])
  const a = new Alert()
  a.title = "Which calendar has your workouts?"
  a.message = "Not in the list? Check that it shows up in the Calendar app on this device first."
  for (const c of all) a.addAction(/^webcal|^https?:/i.test(c.title) && likely(c) === 0 ? "TrainingPeaks" : c.title)
  a.addCancelAction("Cancel")
  const n = await a.presentSheet()
  if (n < 0) return false
  settings.calendarId = all[n].identifier
  settings.calendarTitle = all[n].title
  settings.picks = {}
  save()
  const found = (await CalendarEvent.between(dateOf(TODAY - 30), dateOf(TODAY + 30), [all[n]])).length
  if (!found) await tell("No workouts found", "That calendar has nothing from the last 30 days or the next 30. If it's the wrong one, run this script again and choose Change calendar.")
  return true
}
async function chooseRace() {
  const a = new Alert()
  a.title = "What race are you training for?"
  a.message = "Leave it empty for no countdown."
  a.addTextField("City Marathon", settings.raceName || "")
  a.addAction("Next")
  a.addCancelAction("Cancel")
  if (await a.present() < 0) return
  const name = a.textFieldValue(0).trim()
  if (!name) { delete settings.raceName; delete settings.raceDay; delete settings.raceSet; save(); return }
  const p = new DatePicker()
  p.initialDate = dateOf(settings.raceDay || TODAY + 90)
  let day
  try { day = dayOf(await p.pickDate()) } catch (e) { return }
  const b = new Alert()
  b.title = "When did you start training for it?"
  b.message = "The bar under the countdown fills up from that day to race day."
  b.addAction("Pick the day")
  b.addAction("Today")
  let start = TODAY
  if (await b.present() === 0) {
    const q = new DatePicker()
    q.initialDate = dateOf(settings.raceSet || TODAY)
    try { start = dayOf(await q.pickDate()) } catch (e) {}
  }
  settings.raceSet = Math.min(start, day)
  settings.raceName = name
  settings.raceDay = day
  save()
}
async function openPage(day) {
  let all
  try { all = marked(await loadWorkouts()) } catch (e) { return tell("No workouts now", e.message) }
  await WebView.loadHTML(page(all, day), undefined, undefined, true)
}

async function askKey() {
  const a = new Alert()
  a.title = "Garmin key"
  a.message = "Paste your key from Garmin's Personal API page. It stays on this device. Your other Garmin widgets use the same key."
  a.addSecureTextField("Key")
  a.addAction("Save")
  a.addCancelAction("Cancel")
  if (await a.present() < 0) return
  const typed = a.textFieldValue(0).trim()
  if (!typed) return
  Keychain.set(KEY, typed)
  if (Keychain.contains(TOKEN)) Keychain.remove(TOKEN)
  await showGarmin()
}
async function showGarmin() {
  const g = await loadGarmin(false, true), list = matched(await readPlan(false), g.list)
  const lines = g.list.map(a => SHORT[(a.d + 3) % 7] + " " + SPORTS[a.sport].name + ": " + [span(Math.max(1, Math.round(a.sec / 60))), distanceOf(a.sport, a.meters)].filter(Boolean).join(", "))
  const done = list.filter(w => w.auto).map(w => SHORT[(w.d + 3) % 7] + " " + w.title)
  await tell(g.error ? "Garmin didn't load" : "Garmin this week", [g.error || "", "Recorded:\n" + (lines.join("\n") || "Nothing yet"), "Checked off:\n" + (done.join("\n") || "Nothing yet")].filter(Boolean).join("\n\n"))
}
async function checkUpdates() {
  const said = await app.update()
  const words = said === "new" ? "The widget shows the new version at its next refresh." : said === "same" ? "You have the latest version." : said
  await tell(said === "new" ? "Updated" : said === "same" ? "Up to date" : "No update now", words + (app.version ? "\n\nVersion " + app.version() : ""))
}

async function menu() {
  const portrait = typeof new ListWidget().presentExtraLargePortrait === "function"
  const items = [["Open my workouts", () => openPage(TODAY)],
    app.garmin ? ["Preview medium", async () => (await build("medium", "")).presentMedium()] : null,
    ["Preview large", async () => (await build("large", "")).presentLarge()],
    Device.isPad() ? ["Preview extra large", async () => (await build("extraLarge", "")).presentExtraLarge()] :
      portrait ? ["Preview extra large", async () => (await build("extraLargePortrait", "")).presentExtraLargePortrait()] : null,
    ["Change race", chooseRace], ["Change calendar", chooseCalendar],
    app.garmin ? ["Garmin this week", showGarmin] : null, app.garmin ? ["Garmin key", askKey] : null, app.update ? ["Check for updates", checkUpdates] : null].filter(Boolean)
  const a = new Alert(), r = race()
  a.title = app.title
  a.message = [r ? r.lead + " " + r.rest : "", app.version ? "Version " + app.version() : ""].filter(Boolean).join("\n")
  for (const [name] of items) a.addAction(name)
  a.addCancelAction("Close")
  const n = await a.presentSheet()
  if (n >= 0) await items[n][1]()
}

// ---------- Start ----------
// A test of a new version before it is used: draws a made-up week in each size. It saves nothing, and throws if anything is wrong.
if (app.check) {
  const long = "Main set\n\n" + "Ten minutes steady, then two minutes easy. ".repeat(30)
  const week = [0, 1, 1, 3, 5, 8].map((n, i) => ({ d: mondayOf(TODAY) + n, at: i, did: i === 0, text: i % 2 ? long : "", min: 60, title: "Bike: test " + i, sport: Object.keys(SPORTS)[i], time: "1 h", took: "", dist: "", clock: "" }))
  const r = { left: 100, day: TODAY + 100, name: "Test", share: 0.5, big: "100", unit: "days", lead: "100 days", rest: "to Test" }
  settings.picks = {}
  for (const family of ["small", "medium", "large", "extraLarge", "extraLargePortrait"]) for (const start of [TODAY, mondayOf(TODAY) + 1, mondayOf(TODAY) + 6])
    for (const x of [r, null]) drawWidget(viewOf(week, "test", start), family, x)
  drawLockScreen(week, "accessoryRectangular")
  page(week, TODAY)
  return true
}
if (config.runsInWidget || config.runsInAccessoryWidget) {
  const family = config.widgetFamily || "large"
  if (family.startsWith("accessory")) {
    let all = []
    try { all = marked(await loadWorkouts()) } catch (e) {}
    Script.setWidget(drawLockScreen(all, family))
  } else Script.setWidget(await build(family, args.widgetParameter || "", args.widgetAction && args.widgetAction.id))
} else {
  const asked = Number((args.queryParameters || {}).view)
  if (!settings.calendarId) {
    if (await chooseCalendar()) {
      await chooseRace()
      if (app.garmin && !Keychain.contains(KEY)) await askKey()
      await (await build("large", "")).presentLarge()
    }
  } else if (asked) await openPage(asked)
  else await menu()
}
}
// END OF WORKOUT-WIDGET
