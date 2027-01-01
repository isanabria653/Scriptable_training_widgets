// TRIGLANCE 9
// DISCLAIMER: this code was created with Claude Code, Anthropic's AI coding tool. Use it at your own risk.
// PRIVACY: your calendar, race and any Garmin key stay on this device. Nothing is reported to the author, Claude or anyone else.
// It connects only to GitHub, to download updates, and to Garmin with your own key, if you add one.
//
// All of TriGlance's widgets for Scriptable. TriGlance.js, the small script that people paste, loads this file and keeps it up to date.
// It holds no personal details. In order: settings, calendar, Garmin, workout widgets, Garmin widgets, setup and menu.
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
const FILE = local("triglance-settings.json")
let settings = {}
try { if (fm.fileExists(FILE)) settings = JSON.parse(fm.readString(FILE)) || {} } catch (e) {}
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
const PLAN = local("triglance-plan.json")
async function loadWorkouts(tapped) {
  if (!hasKey()) return readPlan(tapped)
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
  if (!calendar) throw new Error("Can't find your workout calendar. Run TriGlance in Scriptable and choose Change calendar.")
  const events = await CalendarEvent.between(dateOf(from), dateOf(from + 14), [calendar])
  const list = events.map(readEvent).filter(w => w && w.d >= from && w.d < from + 14).sort((a, b) => a.d - b.d || a.did - b.did || a.at - b.at)
  try { fm.writeString(PLAN, JSON.stringify({ v: 3, id: settings.calendarId, from, at: Date.now(), list })) } catch (e) {}
  return list
}

// ---------- Garmin, for people who add their own key ----------
// Garmin's own Personal API. The key stays in the Keychain of this device and is sent only to Garmin.
const HOST = "https://personal.connectapi.garmin.com", KEY = "garmin_personal_api_key", TOKEN = "garmin_personal_api_token"
const KEY_PAGE = "https://connect.garmin.com/app/settings/personalApiToken"
const hasKey = () => Keychain.contains(KEY)
// Garmin limits how many requests a key may make, and does not publish the number. When it says "too many", no widget asks
// again until the wait is over, because more requests could make the block longer.
const PAUSE = local("triglance-garmin-pause.json")
const pause = () => { try { const p = JSON.parse(fm.readString(PAUSE)); return p.until > Date.now() && p.until - Date.now() <= 6 * 3600000 ? p : null } catch (e) { return null } }
const timeText = at => new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
const tooMany = until => new Error("Garmin got too many requests. TriGlance asks again after " + timeText(until) + ".")
async function callGarmin(path, auth, wait, method = "GET") {
  const paused = pause()
  if (paused) throw tooMany(paused.until)
  const q = new Request(HOST + path)
  q.method = method
  q.timeoutInterval = wait
  q.headers = { Authorization: auth, Accept: "*/*" }
  const text = await q.loadString(), status = q.response.statusCode
  if (status >= 200 && status < 300) return text
  if (status === 429) {
    const headers = q.response.headers || {}, name = Object.keys(headers).find(k => k.toLowerCase() === "retry-after"), sec = Number(headers[name])
    const until = Date.now() + (sec > 0 ? Math.min(6 * 3600, Math.max(60, sec)) : 1800) * 1000
    fm.writeString(PAUSE, JSON.stringify({ until }))
    throw tooMany(until)
  }
  const e = new Error("Garmin answered " + status + ".")
  e.status = status
  throw e
}
// Requests that run side by side share one new token.
let newToken = null
async function garminToken(fresh, wait) {
  if (!fresh && Keychain.contains(TOKEN)) {
    const saved = JSON.parse(Keychain.get(TOKEN))
    if (Date.now() - saved.at < 20 * 3600000) return saved.token
  }
  if (!hasKey()) throw new Error("No Garmin key yet. Run TriGlance in Scriptable and choose Connect Garmin.")
  return newToken = newToken || makeToken(wait)
}
async function makeToken(wait) {
  try {
    const token = (await callGarmin("/personalapitoken-service/personal-api/personal-api-key/token", "ApiKey " + Keychain.get(KEY), wait, "POST")).trim()
    Keychain.set(TOKEN, JSON.stringify({ token, at: Date.now() }))
    return token
  } catch (e) {
    throw e.status === 401 || e.status === 403 ? new Error("Garmin didn't accept the key. Run TriGlance in Scriptable and choose Replace Garmin key.") : e
  }
}
// Asks Garmin for data. If it turns the token down, it tries once more with a new one.
async function askGarmin(path, wait = 10) {
  let text
  try { text = await callGarmin(path, "Bearer " + await garminToken(false, wait), wait) } catch (e) {
    if (e.status !== 401) throw e
    text = await callGarmin(path, "Bearer " + await garminToken(true, wait), wait)
  }
  return text ? JSON.parse(text) : null
}
const activitiesPath = (from, to, start = 0) => `/activitylist-service/activities/search/activities?start=${start}&limit=99&excludeChildren=false&startDate=${from}&endDate=${to}`
const DIARY = local("triglance-garmin-week.json")
const garminSport = key => /transition|motor/.test(key) ? null : /swim/.test(key) ? "swim" : /cycling|biking|bike|cyclocross|bmx|(^|_)ride/.test(key) ? "bike" :
  /run/.test(key) ? "run" : /strength/.test(key) ? "lift" : /walk|hik/.test(key) ? "walk" : null
const isoOf = day => new Date(day * DAY).toISOString().slice(0, 10)

// This week's recorded activities, for all widgets together. A tap on a workout takes what is saved, and a failed download never stops the widget.
async function loadGarmin(tapped, force, age = 20 * 60000) {
  const from = mondayOf(TODAY)
  let old = null
  try { old = JSON.parse(fm.readString(DIARY)) } catch (e) {}
  if (!old || old.from !== from) old = { from, at: 0, list: [] }
  if (!hasKey()) return { ...old, list: [], error: "No Garmin key yet." }
  if (tapped || (!force && Date.now() - old.at < age)) return old
  try {
    // The parts of a triathlon come one by one, so that each counts for its own sport.
    const raw = await askGarmin(activitiesPath(isoOf(from), isoOf(TODAY))) || [], parents = new Set(raw.map(a => a.parentId).filter(Boolean))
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
    if (w.time || w.dist) { c.parts.push({ facts: w, gap: 0 }); c.left -= 64 }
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
const HEAD = 80, MINI = 60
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
// The week that holds the shown day. Full: dates, and the minutes under each workout. Slim: letters and drawings only.
const WEEK = 76, SLIM = 39, HOURS = 32, FULL_FOOT = 10 + WEEK + 8 + HOURS, MID_FOOT = 10 + SLIM + 8 + HOURS, SLIM_FOOT = 10 + SLIM + 14
function plate(b, d, on) {
  if (on || d === TODAY) b.backgroundColor = color(INK, on ? 0.28 : 0.12)
}
function week(stack, v, w, slim) {
  const line = stack.addStack(), first = v.road ? mondayOf(TODAY) : mondayOf(v.day)
  const days = Array.from({ length: 7 }, (_, i) => v.all.filter(x => x.d === first + i)), none = days.every(x => !x.length)
  // A day with 2 workouts is a little wider. Free spacers between the days stretch the week to the edge.
  const wider = slim ? 0 : 10, pairs = days.filter(x => x.length === 2).length
  const cell = Math.min(44, Math.floor((w - 48 - pairs * wider) / 7))
  line.topAlignContent()
  days.forEach((list, i) => {
    const d = first + i, on = d === v.day, bold = on || d === TODAY, wide = cell + (list.length === 2 ? wider : 0)
    // No fixed height and no free spacer in it: iOS cuts off what stands over a fixed height.
    if (i) line.addSpacer()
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
  week(stack, v, w, slim)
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

function dark() {
  const w = new ListWidget()
  const g = new LinearGradient()
  g.colors = [color("#1F1F1F"), color("#0D0D0D")]
  g.locations = [0, 1]
  w.backgroundGradient = g
  return w
}
function frame() {
  const w = dark()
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
  // Medium: each workout has its own check, and a second tap on a day goes back.
  else if (id.startsWith("done:")) { toggle(v.list[Number(id.slice(5))]); pick(key, v.day, undefined, 0, v.day === v.start ? Date.now() + 5 * 60000 : undefined) }
  else if (id.startsWith("road:")) { const d = Number(id.slice(5)); pick(key, d === v.day ? v.start : d, undefined, 0) }
  // A tap on the day that is already shown goes back to its first workout, also when that one is done.
  else if (id.startsWith("day:")) pick(key, Number(id.slice(4)), Number(id.slice(4)) === v.day ? 0 : undefined, 0)
  // The wide button: the pages of this workout, then the other workouts of the day, and round again.
  else if (id === "page") v.page < pages - 1 ? pick(key, v.day, v.i, v.page + 1) : pick(key, v.day, more ? v.i + 1 : 0, 0)
  // The arrow: the next workout, on this day or a later one, and after the last one back to the start. Large has no wide button, so it shows the pages first.
  else if (id === "next") {
    if (/^large/.test(key) && v.page < pages - 1) pick(key, v.day, v.i, v.page + 1)
    else if (more) pick(key, v.day, v.i + 1, 0)
    else pick(key, v.next.length ? v.next[0].d : v.start, undefined, 0)
  }
}

// Decides the letters, the pages, and how much room the race and the week get. The coach's text always comes first.
function plan(v, family, r) {
  const size = widgetSize(family), W = size.w - 32, H = size.h - 32, two = family === "extraLarge", low = family === "large"
  const L = { per: two ? 2 : 1, colW: two ? Math.floor((W - 32) / 2) : W, gap: 10, title: 20 }
  // The buttons beside the title: in large the arrow also counts the pages of the day.
  L.titleW = L.colW - 48 - (low ? (v.day === v.start ? 66 : 106) : 80)
  if (v.one && titleLines(v.one, L) > 1) L.title = 17
  const base = { W, H, L, two, r, race: "", week: "", bars: "", pages: 1 }
  const full = { race: r ? "big" : "", week: "full", bars: "full" }, small = race => ({ race: r ? race : "", week: "slim", bars: "slim" }), mid = race => ({ race: r ? race : "", week: "slim", bars: "full" })
  if (!v.one) return { ...base, cols: [], ...full }
  // The same picture with a little less air.
  const tight = { ...L, tight: true, gap: 8, title: 17 }
  const fit = (fonts, h, keep, more, per = L.per, letters = L) => {
    for (const font of fonts) { const cols = pour(v.one, font, { ...letters, per }, h, keep); if (cols.length <= per) return { ...base, font, cols, ...more } }
    return null
  }
  const other = v.list.length > 1 && !low ? 48 : 0   // the room of the button to the other workouts of the day
  const big = r ? HEAD : 0, mini = r ? MINI : 0, smaller = { ...full, race: r ? "mini" : "" }
  if (two) {
    // The workout at the left, the race and the week at the right. A long workout goes on between those two.
    const right = big + FULL_FOOT, got = fit([17, 15], H, [other], full, 1) || fit([17, 15], H, [other, right], full)
    if (got) return got
    const cols = pour(v.one, 15, L, H, [48, right])
    return { ...base, font: 15, cols, pages: Math.ceil(cols.length / 2), ...full }
  }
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

function drawTop(w, v, P, page, step, steps) {
  const top = w.addStack(), one = v.one
  top.topAlignContent()
  if (one) {
    const bare = P.cols[page * P.L.per].parts.some(p => p.facts)
    const word = bare && !one.got ? [sayDay(v.day) + (v.day > TODAY + 1 ? ", " + dateText(v.day) : ""), one.did ? meta(one, "") : one.clock].filter(Boolean).join(" · ") : meta(one, sayDay(v.day, SHORT))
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
  } else if (v.next.length || v.day !== v.start || v.i < v.list.length - 1) round(top, "chevron.right", "Next workout", "next", v.day, true)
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

// ---------- Medium: the countdown, the day's workouts, the week, and a slim line for each sport ----------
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
  if (family === "medium") return drawRoad(v, r)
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
  if (P.pages > 1) {
    const room = shown[0].left + (P.bars === "slim" ? SLIM_FOOT : MID_FOOT)
    if (room >= FULL_FOOT) { P.week = "full"; P.bars = "full" }
    else if (room >= MID_FOOT) P.bars = "full"
  }
  if (P.race === "big" || P.race === "mini") raceHead(w, r, P.W, P.race === "mini")
  // Large: the pages of all workouts of the day are counted together.
  const counts = family === "large" ? v.list.map((one, i) => i === v.i ? P.pages : plan({ ...v, one, i }, family, r).pages) : []
  drawTop(w, v, P, page, counts.slice(0, v.i).reduce((n, x) => n + x, 0) + page + 1, counts.reduce((n, x) => n + x, 0))
  w.addSpacer(P.L.gap)
  if (shown[0]) drawBody(w, shown[0], P.font, P.L)
  w.addSpacer()
  if ((P.pages > 1 || v.list.length > 1) && family !== "large") { pageButton(w, page, P.pages, v, P.L.tight ? 32 : 36); if (P.week) w.addSpacer(P.L.tight ? 8 : 12) }
  foot(w, v, P.W, P)
  return w
}

async function buildWorkout(family, parameter, action) {
  if (!settings.calendarId) return message("Set up your widget", "Open Scriptable and run TriGlance once.")
  try {
    const all = await loadWorkouts(!!action), asked = /tomorrow/i.test(parameter), key = family + (asked ? "+1" : ""), r = race()
    // Medium: from 7 PM tomorrow takes the place of today, once all of today is done.
    const mine = marked(all).filter(w => w.d === TODAY), over = family === "medium" && new Date().getHours() >= 19 && mine.length && mine.every(w => w.did)
    const start = asked || over ? TODAY + 1 : TODAY
    let v = viewOf(marked(all), key, start)
    if (action) {
      // The number of pages counts for 2 taps only.
      const paged = action === "page" || (action === "next" && family === "large")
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

// ---------- Garmin widgets: sleep, overview, load, performance and pace ----------
// Each is one drawing, scaled to fit the widget. They keep their own names in here, apart from the workout widgets.
const garminWidgets = (() => {
const W = 364, H = 170                     // drawing size
const BLUE = "#3B8CFF", ORANGE = "#F08200", RED = "#E5484D"
const STAGE = { deep: "#1D55B8", light: "#3B8CFF", rem: "#B65BD6" }
const SPORT = Object.fromEntries(["swim", "bike", "run", "lift"].map(k => [k, SPORTS[k].color]))

// ----- Data
function day(offset) {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  const two = n => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
}

const MINUTE = 60000
const ask = path => askGarmin(path, 15)
const download = {
  sleep: async () => ({ at: Date.now(), sleep: await ask(`/sleep-service/sleep/dailySleepSummariesByDate?startDate=${day(-6)}&endDate=${day(0)}`) || [] }),
  days: async () => ({ at: Date.now(), days: (await ask(`/usersummary-service/v2/dailysummaries?startDate=${day(-6)}&endDate=${day(0)}`))?.data || [] }),
  load: async () => ({ at: Date.now(), load: await getLoads(ask) }),
  pace: async () => ({ at: Date.now(), pace: await getPaces(ask) }),
  performance: old => getHistory(ask, old),
}

// The week starts on Monday.
const monday = () => day(-((new Date().getDay() + 6) % 7))

const sportOf = key => { const sport = garminSport(key); return sport === "walk" ? null : sport }

async function getActivities(get, from, to = day(0)) {
  const size = 99, all = []
  for (let page = 0; page < 5; page++) {
    const list = await get(activitiesPath(from, to, page * size)) || []
    all.push(...list)
    if (list.length < size) break
  }
  return all
}

// How fast each swim, ride and run of the last 28 days was, in meters per second. Rides under 15 minutes do not count.
async function getPaces(get) {
  return (await getActivities(get, day(-27))).map(a => {
    const sport = sportOf(String(a.activityType?.typeKey || "").toLowerCase()), sec = a.movingDuration > 0 ? a.movingDuration : a.duration
    const speed = a.averageSpeed > 0 ? a.averageSpeed : a.distance / sec
    return { sport, speed, dist: a.distance, long: a.duration, start: String(a.startTimeLocal || "").replace(" ", "T") }
  }).filter(a => ["swim", "bike", "run"].includes(a.sport) && a.dist > 0 && a.speed > 0 && isFinite(a.speed) && (a.sport !== "bike" || a.long >= 900))
}

// Garmin's load for each workout, for the 28 days of the chart and the 27 days before them. The first 3 days of the chart look
// back a little further, but those days hardly count.
async function getLoads(get, from = day(-54), to = day(0)) {
  const all = await getActivities(get, from, to)
  // A triathlon has a load as a whole or for each leg: count it once.
  const has = a => a.activityTrainingLoad > 0
  const legs = new Set(all.filter(a => a.parentId && has(a)).map(a => a.parentId))
  return all.filter(a => has(a) && !legs.has(a.activityId))
    .map(a => ({ date: String(a.startTimeLocal || "").slice(0, 10), v: a.activityTrainingLoad }))
}

// Load for the performance chart. Fitness builds up slowly, so it looks back 30 weeks, in pieces of at most 8 weeks.
// It asks for all of it once a day, and for the last 2 weeks at the other refreshes.
const HISTORY = 210
async function getHistory(get, old) {
  const at = Date.now()
  if (old && old.load && at - old.full < 24 * 3600000) {
    const from = day(-13)
    return { at, full: old.full, load: [...old.load.filter(a => a.date < from), ...await getLoads(get, from)] }
  }
  const load = []
  for (let back = HISTORY - 1; back >= 0; back -= 55) load.push(...await getLoads(get, day(-back), day(-Math.max(0, back - 54))))
  return { at, full: at, load }
}

// One kind of data. The last good download is kept on the phone, for when it is new enough or there is no connection.
async function part(name, force, isFresh) {
  const file = local(`triglance-${name}.json`)
  let old = null
  try { if (fm.fileExists(file)) old = JSON.parse(fm.readString(file)) } catch (e) {}
  if (!old || !old[name === "performance" ? "load" : name]) old = null
  if (!force && old && isFresh(old)) return old
  try {
    const data = await download[name](force ? null : old)
    fm.writeString(file, JSON.stringify(data))
    return data
  } catch (e) {
    if (old && !force) return { ...old, stale: true }
    throw e
  }
}

// Each kind of data is asked for as often as it changes, to stay under Garmin's limit. A tap asks for all that the widget shows.
const getSleep = (force, tapped) => part("sleep", force, old => Date.now() - old.at < (tapped ? 1 : forDay(old.sleep, day(0))?.sleepTimeSeconds ? 180 : 25) * MINUTE)
// iOS limits the refreshes by itself, so 2 minutes is enough here. It also makes a tap work when Scriptable doesn't say that it was one.
const getDays = (force, tapped) => part("days", force, old => Date.now() - old.at < (tapped ? 1 : 2) * MINUTE)
const getWeek = (force, tapped) => loadGarmin(false, force, (tapped ? 1 : 20) * MINUTE)

// Load, performance and pace change only with a new activity. This week's activities tell when there is one.
// Garmin may still change the load of a workout, so for 3 hours after one the widgets ask again after 10 minutes, and at other
// times after an hour: this week's activities leave out walks and other sports, and those can have a load too.
async function getWorkouts(name, force, tapped) {
  const week = await getWeek(force, tapped), seen = week.from + "|" + week.list.map(a => [a.d, a.start, a.sec].join(" ")).join()
  const file = local(`triglance-${name}-seen.json`)
  let last = ""
  try { last = fm.readString(file) } catch (e) {}
  const ended = Math.max(0, ...week.list.map(a => dateOf(a.d).getTime() + a.start * MINUTE + a.sec * 1000)), age = tapped ? 1 : Date.now() - ended < 180 * MINUTE ? 10 : 60
  const data = await part(name, force, old => Date.now() - old.at < age * MINUTE && last === seen)
  if (data.stale) return data
  if (last !== seen) fm.writeString(file, seen)
  return { ...data, at: Math.max(data.at, week.at), stale: !!week.error }
}

async function getData(force, kind, tapped) {
  if (kind === "sleep") return getSleep(force, tapped)
  if (kind === "overview" || kind === "overviewLarge") {
    // Side by side, because a widget gets little time. Without sleep or training, the steps and Body Battery still show.
    const [days, sleep, week] = await Promise.all([getDays(force, tapped), getSleep(force, tapped).catch(() => ({ sleep: [] })), getWeek(force, tapped)])
    const training = week.at ? week.list.filter(a => SPORT[a.sport]).map(a => ({ date: isoOf(a.d), sport: a.sport, sec: a.sec })) : null
    const data = { at: days.at, stale: days.stale, days: days.days, sleep: sleep.sleep, training }
    if (kind === "overview") return data
    try { return { ...data, load: (await getWorkouts("load", force, tapped)).load } } catch (e) { return data }
  }
  return getWorkouts(kind === "performanceLarge" ? "performance" : kind, force, tapped)
}

// ----- Drawing
const isNum = v => typeof v === "number" && isFinite(v)
const hm = sec => { const m = Math.round(sec / 60); return `${Math.floor(m / 60)}h ${m % 60}m` }
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
const utc = iso => new Date(iso + "T00:00:00Z")
const HOUR12 = /[ap]\.?m/i.test(new Date().toLocaleTimeString())

function clock(min) {
  const m = ((Math.round(min) % 1440) + 1440) % 1440, h = Math.floor(m / 60)
  return `${HOUR12 ? h % 12 || 12 : h}:${String(m % 60).padStart(2, "0")}`
}

function newCanvas(h = H) {
  const c = new DrawContext()
  c.size = new Size(W, h)
  c.opaque = false
  c.respectScreenScale = true
  return c
}

function text(c, s, x, y, w, font, col, align = "left") {
  c.setFont(font)
  c.setTextColor(col)
  if (align === "right") c.setTextAlignedRight()
  else if (align === "center") c.setTextAlignedCenter()
  else c.setTextAlignedLeft()
  c.drawTextInRect(String(s), new Rect(x, y, w, 60))
}

function box(c, x, y, w, h, r, col) {
  const p = new Path()
  const k = Math.min(r, w / 2, h / 2)
  p.addRoundedRect(new Rect(x, y, w, h), k, k)
  c.addPath(p)
  c.setFillColor(col)
  c.fillPath()
}

function shape(c, points, col) {
  const p = new Path()
  points.forEach(([x, y], i) => i ? p.addLine(new Point(x, y)) : p.move(new Point(x, y)))
  p.closeSubpath()
  c.addPath(p)
  c.setFillColor(col)
  c.fillPath()
}

function line(c, points, width, col) {
  const p = new Path()
  points.forEach(([x, y], i) => i ? p.addLine(new Point(x, y)) : p.move(new Point(x, y)))
  c.addPath(p)
  c.setStrokeColor(col)
  c.setLineWidth(width)
  c.strokePath()
}

// Part of a ring. Degrees run clockwise from the top.
function arc(c, cx, cy, r, width, from, to, col, round) {
  if (to - from < 0.5) return
  const at = (deg, rad) => [cx + rad * Math.sin(deg * Math.PI / 180), cy - rad * Math.cos(deg * Math.PI / 180)]
  const n = Math.max(2, Math.ceil((to - from) / 3)), outer = [], inner = []
  for (let i = 0; i <= n; i++) {
    const deg = from + (to - from) * i / n
    outer.push(at(deg, r + width / 2))
    inner.unshift(at(deg, r - width / 2))
  }
  shape(c, outer.concat(inner), col)
  if (round) for (const deg of [from, to]) {
    const [x, y] = at(deg, r)
    c.setFillColor(col)
    c.fillEllipse(new Rect(x - width / 2, y - width / 2, width, width))
  }
}

const ICONS = {
  moon(c, x, y, s, col) {
    const pts = []
    for (let a = -40; a <= 220; a += 10) pts.push([.46 + .46 * Math.cos((a + 0) * Math.PI / 180), .52 + .46 * Math.sin(a * Math.PI / 180)])
    const [ax, ay] = pts[pts.length - 1], [bx, by] = pts[0]
    for (let i = 1; i < 12; i++) {
      const t = i / 12, u = 1 - t
      pts.push([u * u * ax + 2 * u * t * .52 + t * t * bx, u * u * ay + 2 * u * t * 1.02 + t * t * by])
    }
    // turned, so that the crescent opens to the upper right
    const q = -Math.PI / 5
    shape(c, pts.map(([a, b]) => [x + s * (.5 + (a - .5) * Math.cos(-q) - (b - .5) * Math.sin(-q)), y + s * (.5 + (a - .5) * Math.sin(-q) + (b - .5) * Math.cos(-q))]), col)
  },
  bolt(c, x, y, s, col) {
    shape(c, [[.62, 0], [.14, .58], [.46, .58], [.36, 1], [.86, .4], [.54, .4]].map(([a, b]) => [x + a * s, y + b * s]), col)
  },
  steps(c, x, y, s, col) {
    c.setFillColor(col)
    c.fillEllipse(new Rect(x + s * .06, y + s * .02, s * .36, s * .54))
    c.fillEllipse(new Rect(x + s * .12, y + s * .62, s * .26, s * .22))
    c.fillEllipse(new Rect(x + s * .56, y + s * .16, s * .36, s * .54))
    c.fillEllipse(new Rect(x + s * .6, y + s * .76, s * .26, s * .22))
  },
  watch(c, x, y, s, col) {
    arc(c, x + s * .5, y + s * .57, s * .36, s * .13, 0, 360, col)
    box(c, x + s * .36, y, s * .28, s * .12, s * .05, col)
    line(c, [[x + s * .5, y + s * .57], [x + s * .5, y + s * .36]], s * .12, col)
  },
}

const scoreColor = v => !isNum(v) ? GRAY : v >= 90 ? BLUE : v >= 80 ? GREEN : v >= 60 ? ORANGE : RED
const scoreWord = v => v >= 90 ? "Excellent" : v >= 80 ? "Good" : v >= 60 ? "Fair" : "Poor"
const scoreOf = s => s?.sleepScores?.overall?.value
const forDay = (list, date) => list.find(x => x.calendarDate === date)

function staleNote(data) {
  const d = new Date(data.at)
  const old = Date.now() - data.at > 20 * 3600000
  return "as of " + (old ? WEEKDAYS[d.getDay()] + " " : "") + clock(d.getHours() * 60 + d.getMinutes())
}

// ----- Sleep: last night, with a small week beside it
function drawSleep(data) {
  const c = newCanvas()
  const week = [-6, -5, -4, -3, -2, -1, 0].map(i => {
    const date = day(i), s = forDay(data.sleep, date)
    return { date, sec: s?.sleepTimeSeconds || 0, s }
  })
  const night = week[6], slept = week.filter(n => n.sec)
  const score = night.sec ? scoreOf(night.s) : null

  text(c, "Sleep", 16, 12, 100, Font.semiboldSystemFont(15), color(INK))
  const avg = data.stale ? staleNote(data) : slept.length ? "7-day avg " + hm(slept.reduce((a, n) => a + n.sec, 0) / slept.length) : ""
  text(c, avg, 180, 13, 168, Font.mediumRoundedSystemFont(13), color(GRAY), "right")

  // Last night
  if (night.sec) {
    const known = isNum(score), beside = !known ? 16 : score >= 100 ? 108 : 82
    if (known) text(c, Math.round(score), 16, 39, 100, Font.boldRoundedSystemFont(48), color(INK))
    if (known) text(c, scoreWord(score), beside, 49, 90, Font.semiboldSystemFont(15), color(scoreColor(score)))
    text(c, hm(night.sec), beside, known ? 69 : 56, 90, Font.mediumRoundedSystemFont(known ? 15 : 24), color(known ? GRAY : INK))
  } else {
    text(c, "No sleep yet", 16, 58, 160, Font.semiboldSystemFont(17), color(GRAY))
  }

  // Seven nights, by length
  const left = 208, colW = 20, foot = 86, tall = 42
  const most = Math.max(8 * 3600, ...week.map(n => n.sec))
  week.forEach((n, i) => {
    const mid = left + colW * (i + 0.5), h = n.sec ? Math.max(10, n.sec / most * tall) : 3, now = i === 6
    box(c, mid - 5, foot - h, 10, h, 5, !n.sec ? color(INK, 0.16) : now ? color(BLUE) : color(BLUE, 0.38))
    text(c, WEEKDAYS[utc(n.date).getUTCDay()][0], mid - 10, 91, 20, now ? Font.boldSystemFont(11) : Font.regularSystemFont(11), color(now ? INK : GRAY), "center")
  })

  // Last night's stages
  const parts = night.sec ? [["deep", "Deep", night.s.deepSleepSeconds], ["light", "Light", night.s.lightSleepSeconds], ["rem", "REM", night.s.remSleepSeconds]].filter(p => p[2] > 0) : []
  const total = parts.reduce((a, p) => a + p[2], 0), room = W - 32 - 3 * (parts.length - 1)
  if (!total) box(c, 16, 120, W - 32, 8, 4, color(INK, 0.16))
  let x = 16
  parts.forEach(([k, name, sec], i) => {
    const w = sec / total * room, lx = 16 + i * 120
    box(c, x, 120, w, 8, 4, color(STAGE[k]))
    x += w + 3
    c.setFillColor(color(STAGE[k]))
    c.fillEllipse(new Rect(lx, 141, 7, 7))
    text(c, `${name} ${hm(sec)}`, lx + 12, 136.5, 105, Font.mediumRoundedSystemFont(12), color(GRAY))
  })
  return c.getImage()
}

// ----- Overview: four tiles
function drawOverview(data) {
  const c = newCanvas()
  drawToday(c, data)
  return c.getImage()
}

// Only draws: getImage() empties the canvas, so it is called once, when the whole picture is done.
function drawToday(c, data) {
  const d = data.days.filter(x => x.calendarDate && isNum(x.movement?.steps?.value))
    .sort((a, b) => a.calendarDate < b.calendarDate ? 1 : -1)[0]
  const date = d?.calendarDate || day(0), u = utc(date)
  const s = forDay(data.sleep, date)

  text(c, `${WEEKDAYS[u.getUTCDay()]}, ${MONTHS[u.getUTCMonth()]} ${u.getUTCDate()}`, 16, 11, 150, Font.semiboldSystemFont(15), color(INK))
  const rest = d?.heartRate?.restingValue
  // The time is when Garmin gave the steps and Body Battery. It always shows, so that people can see how new they are.
  const note = (isNum(rest) ? `Resting HR ${rest} · ` : "") + staleNote(data)
  text(c, note, 120, 12, 228, Font.mediumRoundedSystemFont(13), color(GRAY), "right")

  const gap = 8, tw = (W - 32 - gap * 3) / 4, ty = 38, th = 120, r = 23, lw = 5
  const tile = (i, icon, name, detail, value, size, ring) => {
    const x = 16 + i * (tw + gap), cx = x + tw / 2, cy = ty + 52
    box(c, x, ty, tw, th, 14, color(INK, 0.08))
    ICONS[icon](c, cx - 6.5, ty + 8, 13, color(GRAY))
    ring(cx, cy)
    text(c, value, x, cy - size * 0.6, tw, Font.boldRoundedSystemFont(size), color(value === "–" ? GRAY : INK), "center")
    text(c, name, x, ty + 84, tw, Font.semiboldSystemFont(11), color(INK), "center")
    text(c, detail, x, ty + 99, tw, Font.mediumRoundedSystemFont(10), color(GRAY), "center")
  }
  const track = (cx, cy, a = 0, b = 360) => arc(c, cx, cy, r, lw, a, b, color("#474749"), b - a < 360)

  const score = scoreOf(s)
  tile(0, "moon", "Sleep", s?.sleepTimeSeconds ? hm(s.sleepTimeSeconds) : "No sleep yet", isNum(score) ? Math.round(score) : "–", 18, (cx, cy) => {
    const parts = [["deep", s?.deepSleepSeconds], ["light", s?.lightSleepSeconds], ["rem", s?.remSleepSeconds]].filter(p => p[1] > 0)
    const total = parts.reduce((a, p) => a + p[1], 0)
    if (!total) return track(cx, cy)
    let at = 0
    for (const [k, sec] of parts) {
      const sweep = sec / total * 360
      arc(c, cx, cy, r, lw, at + 2, at + sweep - 2, color(STAGE[k]))
      at += sweep
    }
  })

  const bb = d?.bodyBattery?.latestValue, up = d?.bodyBattery?.chargedValue
  tile(1, "bolt", "Body Battery", isNum(up) ? `+${up} charged` : "of 100", isNum(bb) ? bb : "–", 18, (cx, cy) => {
    track(cx, cy, -140, 140)
    if (isNum(bb) && bb > 0) arc(c, cx, cy, r, lw, -140, -140 + 280 * Math.min(1, bb / 100), color(bb <= 25 ? ORANGE : BLUE), true)
  })

  const steps = d?.movement?.steps?.value, goal = d?.movement?.steps?.goal
  const commas = n => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ",")
  const shown = !isNum(steps) ? "–" : steps >= 10000 ? (steps / 1000).toFixed(1) + "k" : commas(steps)
  tile(2, "steps", "Steps", goal > 0 ? "of " + commas(goal) : "today", shown, 13, (cx, cy) => {
    track(cx, cy)
    if (goal > 0 && steps > 0) arc(c, cx, cy, r, lw, 0, 360 * Math.min(1, steps / goal), color(steps >= goal ? GREEN : ORANGE), steps < goal)
  })

  const week = data.training && data.training.filter(a => a.date >= monday())
  const sec = week ? week.reduce((a, x) => a + x.sec, 0) : 0
  const time = !week ? "–" : !sec ? "0h" : sec < 3570 ? Math.max(1, Math.round(sec / 60)) + "m" : (sec / 3600).toFixed(1) + "h"
  tile(3, "watch", "Training", week ? "this week" : "No data", time, 14, (cx, cy) => {
    const parts = Object.keys(SPORT).map(k => [k, (week || []).filter(a => a.sport === k).reduce((a, x) => a + x.sec, 0)]).filter(p => p[1] > 0)
    if (!parts.length) return track(cx, cy)
    if (parts.length === 1) return arc(c, cx, cy, r, lw, 0, 360, color(SPORT[parts[0][0]]))
    let at = 0
    for (const [k, t] of parts) {
      const sweep = t / sec * 360, trim = Math.min(2, sweep / 4)
      arc(c, cx, cy, r, lw, at + trim, at + sweep - trim, color(SPORT[k]))
      at += sweep
    }
  })
}

// ----- Large overview: the four tiles, this week by day and sport, and the training load
function drawOverviewLarge(data) {
  const c = newCanvas(382), x0 = 16, w = W - 32, bx = 166, bw = 166
  drawToday(c, data)
  const title = (s, y) => text(c, s, x0 + 12, y + 10, 140, Font.semiboldSystemFont(13), color(INK))
  const short = sec => !sec ? "–" : sec < 3570 ? Math.max(1, Math.round(sec / 60)) + "m" : (sec / 3600).toFixed(1) + "h"

  // This week, Monday to Sunday
  const y = 166, mon = -((new Date().getDay() + 6) % 7), list = (data.training || []).filter(a => a.date >= monday())
  box(c, x0, y, w, 110, 14, color(INK, 0.08))
  title("This week", y)
  if (!data.training) text(c, "No data", bx, y + 46, bw, Font.semiboldSystemFont(13), color(GRAY), "center")
  else {
    const sum = f => list.filter(f).reduce((a, x) => a + x.sec, 0)
    Object.entries({ swim: "Swim", bike: "Bike", run: "Run", lift: "Strength" }).forEach(([k, name], i) => {
      const ry = y + 32 + i * 17.5, sec = sum(a => a.sport === k)
      c.setFillColor(color(SPORT[k], sec ? 1 : 0.4))
      c.fillEllipse(new Rect(x0 + 12, ry + 4, 7, 7))
      text(c, name, x0 + 25, ry, 60, Font.regularSystemFont(12), color(GRAY))
      text(c, short(sec), x0 + 76, ry, 46, Font.semiboldRoundedSystemFont(12), color(sec ? INK : GRAY), "right")
    })
    const col = bw / 7, foot = y + 86, tall = 66, days = [0, 1, 2, 3, 4, 5, 6].map(i => day(mon + i))
    const most = Math.max(3600, ...days.map(d => sum(a => a.date === d)))
    days.forEach((d, i) => {
      const mid = bx + col * (i + 0.5), now = d === day(0), parts = Object.keys(SPORT).map(k => [k, sum(a => a.sport === k && a.date === d)]).filter(p => p[1])
      if (!parts.length) box(c, mid - 6, foot - 3, 12, 3, 1.5, color(INK, 0.16))
      let at = foot
      parts.forEach(([k, sec]) => {
        const h = Math.max(4, sec / most * (tall - 2 * (parts.length - 1)))
        box(c, mid - 6, at - h, 12, h, 3, color(SPORT[k]))
        at -= h + 2
      })
      text(c, "MTWTFSS"[i], mid - 10, foot + 5, 20, now ? Font.boldSystemFont(11) : Font.regularSystemFont(11), color(now ? INK : GRAY), "center")
    })
  }

  // Training load: today's number on a scale with the optimal range in green
  const ly = 284
  box(c, x0, ly, w, 86, 14, color(INK, 0.08))
  title("Training load", ly)
  const now = data.load && loadDays(data.load)[27]
  if (!now || !now.chronic) text(c, "No data", bx, ly + 34, bw, Font.semiboldSystemFont(13), color(GRAY), "center")
  else {
    const [word, hue] = loadStatus(now), end = Math.max(now.high * 1.3, now.acute * 1.1), px = v => bx + bw * v / end, by = ly + 40
    text(c, Math.round(now.acute), x0 + 12, ly + 27, 110, Font.boldRoundedSystemFont(28), color(INK))
    text(c, word, x0 + 12, ly + 61, 110, Font.semiboldSystemFont(12), color(hue))
    box(c, bx, by, bw, 8, 4, color(INK, 0.16))
    box(c, px(now.low), by, px(now.high) - px(now.low), 8, 4, color(GREEN))
    c.setFillColor(color("#1A1A1A"))
    c.fillEllipse(new Rect(px(now.acute) - 9, by - 5, 18, 18))
    c.setFillColor(color(INK))
    c.fillEllipse(new Rect(px(now.acute) - 6.5, by - 2.5, 13, 13))
    const f = Font.regularSystemFont(11)
    text(c, `Optimal ${Math.round(now.low)}–${Math.round(now.high)}`, bx, by + 18, bw, f, color(GRAY), "right")
  }
  return c.getImage()
}

const loadStatus = d => {
  const ratio = d.chronic ? d.acute / d.chronic : 0
  return !d.chronic ? ["No status", GRAY] : ratio < 0.8 ? ["Low", BLUE] : ratio < 1.5 ? ["Optimal", GREEN] : ratio < 2 ? ["High", ORANGE] : ["Very high", RED]
}

// ----- Training load: four weeks, as in Garmin Connect
// Garmin publishes no formula, so this is an estimate, fitted to a chart in Garmin Connect:
// acute = the last 10 days, each counting a tenth less than the day after it, scaled to a week.
// chronic = an average week over the last 31 days, in which the days around 9 days ago count most and the oldest hardly count.
// Optimal = 0.8 to 1.5 times chronic.
const CHRONIC = Array.from({ length: 31 }, (_, k) => 0.29 * (1 - ((k - 9) / 22) ** 2))
function loadDays(list) {
  const sum = {}
  for (const a of list) sum[a.date] = (sum[a.date] || 0) + a.v
  const on = i => sum[day(i)] || 0
  return Array.from({ length: 28 }, (_, n) => {
    let acute = 0, chronic = 0
    for (let k = 0; k < 10; k++) acute += on(n - 27 - k) * (10 - k) / 10 * 7 / 5.5
    CHRONIC.forEach((part, k) => chronic += on(n - 27 - k) * part)
    return { acute, low: chronic * 0.8, high: chronic * 1.5, chronic }
  })
}

function drawLoad(data) {
  const c = newCanvas(), days = loadDays(data.load), now = days[27], ratio = now.chronic ? now.acute / now.chronic : 0
  text(c, "Training load", 16, 12, 140, Font.semiboldSystemFont(15), color(INK))
  const note = data.stale ? staleNote(data) : now.chronic ? `Optimal ${Math.round(now.low)}–${Math.round(now.high)}` : ""
  text(c, note, 180, 13, 168, Font.mediumRoundedSystemFont(13), color(GRAY), "right")
  if (!days.some(d => d.chronic)) {
    text(c, "No training load in the last 4 weeks", 16, 78, W - 32, Font.semiboldSystemFont(15), color(GRAY), "center")
    return c.getImage()
  }

  const [word, hue] = loadStatus(now)
  const shown = Math.round(now.acute)
  text(c, shown, 16, 52, 104, Font.boldRoundedSystemFont(shown > 999 ? 34 : 42), color(INK))
  text(c, word, 17, 103, 100, Font.semiboldSystemFont(15), color(hue))
  if (now.chronic) text(c, `Ratio ${ratio.toFixed(1)}`, 17, 123, 100, Font.mediumRoundedSystemFont(13), color(GRAY))

  // The chart
  const x0 = 124, x1 = 318, y0 = 134, y1 = 44
  const most = Math.max(...days.map(d => Math.max(d.acute, d.high)))
  const step = [25, 50, 100, 200, 250, 500, 1000, 2000].find(n => most / n <= 3) || 5000
  const top = Math.max(1, Math.ceil(most / step)) * step
  const px = i => x0 + (x1 - x0) * i / 27, py = v => y0 - (y0 - y1) * v / top
  for (let v = 0; v <= top; v += step) {
    line(c, [[x0, py(v)], [x1, py(v)]], 0.7, color(INK, 0.16))
    text(c, v, x1 + 4, py(v) - 6.5, 28, Font.regularSystemFont(10), color(GRAY), "right")
  }
  shape(c, days.map((d, i) => [px(i), py(d.high)]).concat(days.map((d, i) => [px(i), py(d.low)]).reverse()), color(GREEN, 0.55))
  line(c, days.map((d, i) => [px(i), py(d.acute)]), 1.8, color(INK))
  const dot = (i, r) => {
    c.setFillColor(color(INK))
    c.fillEllipse(new Rect(px(i) - r, py(days[i].acute) - r, r * 2, r * 2))
  }
  days.forEach((d, i) => dot(i, i === 27 ? 4 : 2))
  const f = Font.regularSystemFont(10), start = utc(day(-27))
  text(c, `${MONTHS[start.getUTCMonth()]} ${start.getUTCDate()}`, x0 - 4, 141, 60, f, color(GRAY))
  text(c, "Today", x1 - 56, 141, 60, f, color(GRAY), "right")
  return c.getImage()
}

// ----- Performance: fitness, fatigue and form, as in the Performance Management Chart of TrainingPeaks, but from Garmin's load
// Each day, fitness moves 1/42 of the way to that day's load, and fatigue 1/7. Form = fitness minus fatigue of the day before.
// The days ahead have no load, to show how fitness, fatigue and form change with rest.
const AHEAD = 14
function performanceDays(list) {
  const sum = {}
  for (const a of list) sum[a.date] = (sum[a.date] || 0) + a.v
  let fitness = 0, fatigue = 0
  return Array.from({ length: HISTORY + AHEAD }, (_, n) => {
    const i = n - HISTORY + 1, load = i > 0 ? 0 : sum[day(i)] || 0, form = fitness - fatigue
    fitness += (load - fitness) / 42
    fatigue += (load - fatigue) / 7
    return { i, load, form, fitness, fatigue }
  })
}
const formWord = v => v > 5 ? "Fresh" : v >= -10 ? "Neutral" : v >= -30 ? "Tired" : "Very tired"

function dashes(c, points, width, col) {
  let left = 4, on = true
  for (let i = 1; i < points.length; i++) {
    let [x, y] = points[i - 1]
    const [ex, ey] = points[i]
    for (let far = Math.hypot(ex - x, ey - y); far > 0.01;) {
      const go = Math.min(left, far), nx = x + (ex - x) * go / far, ny = y + (ey - y) * go / far
      if (on) line(c, [[x, y], [nx, ny]], width, col)
      x = nx; y = ny; far -= go; left -= go
      if (left <= 0.01) { on = !on; left = on ? 4 : 3 }
    }
  }
}

const PERFORMANCE = { fitness: ["Fitness", "#3B8CFF"], fatigue: ["Fatigue", "#E0559A"], form: ["Form", "#C98500"] }

// The heading of both sizes, with today's numbers. Without any load it says so, and returns null.
function performanceOf(c, data, h) {
  const all = performanceDays(data.load), first = all.findIndex(d => d.load), now = all[HISTORY - 1]
  text(c, "Performance", 16, 12, 140, Font.semiboldSystemFont(15), color(INK))
  if (data.stale) text(c, staleNote(data), 180, 13, 168, Font.mediumRoundedSystemFont(13), color(GRAY), "right")
  if (first < 0) {
    text(c, "No training load in the last 30 weeks", 16, h / 2 - 8, W - 32, Font.semiboldSystemFont(15), color(GRAY), "center")
    return null
  }
  const whole = v => Math.round(v) || 0, form = whole(now.form)
  return {
    // 90 days, or from the first workout for people who started later, but never under 4 weeks
    days: all.slice(Math.min(HISTORY - 28, Math.max(HISTORY - 90, first - 1))), word: formWord(now.form),
    numbers: { fitness: whole(now.fitness), fatigue: whole(now.fatigue), form: (form > 0 ? "+" : form < 0 ? "\u2212" : "") + Math.abs(form) },
  }
}

// One chart of some of the lines between y1 and y0, as many days wide as the list. The dashed part is after today.
function performanceChart(c, days, keys, x0, x1, y1, y0, lines) {
  const today = days.length - 1 - AHEAD, all = days.flatMap(d => keys.map(k => d[k])), high = Math.max(0, ...all), low = Math.min(0, ...all)
  const step = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find(n => Math.ceil(high / n) - Math.floor(low / n) <= lines) || 2000
  const top = Math.max(step, Math.ceil(high / step) * step), foot = Math.floor(low / step) * step
  const px = i => x0 + (x1 - x0) * i / (days.length - 1), py = v => y0 - (y0 - y1) * (v - foot) / (top - foot)
  for (let v = foot; v <= top; v += step) {
    line(c, [[x0, py(v)], [x1, py(v)]], 0.7, color(INK, v ? 0.12 : 0.35))
    text(c, String(v).replace("-", "\u2212"), x1, py(v) - 6.5, 28, Font.regularSystemFont(10), color(GRAY), "right")
  }
  line(c, [[px(today), y1 - 4], [px(today), y0]], 0.7, color(INK, 0.3))
  const paths = keys.map(k => [k, color(PERFORMANCE[k][1]), days.map((d, i) => [px(i), py(d[k])])])
  for (const [k, , pts] of paths) if (k === "fitness") shape(c, [...pts.slice(0, today + 1), [px(today), py(0)], [x0, py(0)]], color(PERFORMANCE[k][1], 0.2))
  for (const [k, hue, pts] of paths) {
    // One piece at a time: a sharp turn in a single line would grow a spike.
    for (let i = 1; i <= today; i++) line(c, [pts[i - 1], pts[i]], 1.8, hue)
    dashes(c, pts.slice(today), 1.5, color(PERFORMANCE[k][1], 0.85))
  }
  for (const [, hue, pts] of paths) for (const [r, col] of [[5, color("#141414")], [3.5, hue]]) {
    c.setFillColor(col)
    c.fillEllipse(new Rect(pts[today][0] - r, pts[today][1] - r, r * 2, r * 2))
  }
}

function performanceDates(c, days, x0, x1, y, rest) {
  const f = Font.regularSystemFont(10), d = utc(day(days[0].i)), today = x0 + (x1 - x0) * (days.length - 1 - AHEAD) / (days.length - 1)
  text(c, `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`, x0, y, 60, f, color(GRAY))
  text(c, "Today", today - 25, y, 50, f, color(INK), "center")
  if (rest) text(c, "If you rest", x1 - 32, y, 60, f, color(GRAY), "right")
}

function drawPerformance(data) {
  const c = newCanvas(), p = performanceOf(c, data, H)
  if (!p) return c.getImage()
  Object.entries(PERFORMANCE).forEach(([k, [name, hue]], n) => {
    const y = 43 + n * 38
    c.setFillColor(color(hue))
    c.fillEllipse(new Rect(16, y + 11, 8, 8))
    text(c, name, 30, y + 1, 60, Font.semiboldSystemFont(12), color(INK))
    text(c, k === "fitness" ? "6-week load" : k === "fatigue" ? "7-day load" : p.word, 30, y + 16, 66, Font.regularSystemFont(11), color(GRAY))
    text(c, p.numbers[k], 88, y + 2, 48, Font.boldRoundedSystemFont(22), color(INK), "right")
  })
  performanceChart(c, p.days, ["fitness", "fatigue", "form"], 150, 320, 44, 136, 5)
  performanceDates(c, p.days, 150, 320, 143)
  return c.getImage()
}

function drawPerformanceLarge(data) {
  const c = newCanvas(382), p = performanceOf(c, data, 382)
  if (!p) return c.getImage()
  Object.entries(PERFORMANCE).forEach(([k, [name, hue]], n) => {
    const x = 16 + n * 113.5
    box(c, x, 38, 105, 76, 14, color(INK, 0.08))
    c.setFillColor(color(hue))
    c.fillEllipse(new Rect(x + 12, 51, 8, 8))
    text(c, name, x + 25, 47, 76, Font.semiboldSystemFont(12), color(INK))
    text(c, p.numbers[k], x + 12, 62, 88, Font.boldRoundedSystemFont(28), color(INK))
    text(c, k === "fitness" ? "6-week load" : k === "fatigue" ? "7-day load" : p.word, x + 12, 94, 90, Font.regularSystemFont(11), color(GRAY))
  })
  performanceChart(c, p.days, ["fitness", "fatigue"], 16, 320, 134, 248, 3)
  performanceChart(c, p.days, ["form"], 16, 320, 272, 348, 3)
  performanceDates(c, p.days, 16, 320, 355, true)
  return c.getImage()
}

// ----- Pace: each swim, ride and run of four weeks
// Miles and yards where the device's region uses them.
function unitsOf() {
  const region = (Device.locale().match(/[_-]([A-Z]{2})(?![A-Za-z])/) || [])[1]
  const pace = (meters) => v => { const t = Math.round(meters / v); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}` }
  const miles = ["US", "GB", "LR", "MM"].includes(region)
  return {
    swim: region === "US" ? ["/100 yd", pace(91.44)] : ["/100 m", pace(100)],
    bike: miles ? ["mph", v => (v * 2.236936).toFixed(1)] : ["km/h", v => (v * 3.6).toFixed(1)],
    run: miles ? ["/mi", pace(1609.344)] : ["/km", pace(1000)],
  }
}

function sportPicture(c, sport, x, y, s, col) {
  const at = list => list.map(([a, b]) => [x + a * s, y + b * s]), w = s * 0.11
  const disc = (a, b, r) => { c.setFillColor(col); c.fillEllipse(new Rect(x + (a - r) * s, y + (b - r) * s, r * 2 * s, r * 2 * s)) }
  if (sport === "swim") {
    disc(0.8, 0.22, 0.12)
    line(c, at([[0.12, 0.3], [0.42, 0.16], [0.66, 0.48]]), w, col)
    for (const h of [0.62, 0.86]) line(c, at(Array.from({ length: 17 }, (_, i) => [i / 16, h + 0.06 * Math.sin(i / 16 * Math.PI * 4)])), w, col)
  } else if (sport === "bike") {
    for (const a of [0.2, 0.8]) arc(c, x + a * s, y + 0.68 * s, s * 0.17, w, 0, 360, col)
    line(c, at([[0.2, 0.68], [0.36, 0.36], [0.68, 0.36], [0.48, 0.68], [0.2, 0.68]]), w * 0.9, col)
    line(c, at([[0.36, 0.36], [0.48, 0.68]]), w * 0.9, col)
    line(c, at([[0.8, 0.68], [0.64, 0.2], [0.78, 0.2]]), w * 0.9, col)
    line(c, at([[0.28, 0.27], [0.44, 0.27]]), w, col)
  } else {
    disc(0.66, 0.13, 0.12)
    line(c, at([[0.56, 0.3], [0.44, 0.58], [0.64, 0.72], [0.58, 0.98]]), w * 1.2, col)
    line(c, at([[0.44, 0.58], [0.32, 0.8], [0.08, 0.8]]), w * 1.2, col)
    line(c, at([[0.18, 0.5], [0.3, 0.32], [0.56, 0.3], [0.7, 0.48], [0.9, 0.46]]), w, col)
  }
}

function drawPace(data) {
  const tall = 382, c = newCanvas(tall), units = unitsOf(), gap = 8, cw = W - 24, ch = (tall - 24 - gap * 2) / 3
  const from = utc(day(-27)).getTime(), span = 28 * 86400000
  ;[["swim", "Swim", "No swims"], ["bike", "Bike", "No rides"], ["run", "Run", "No runs"]].forEach(([sport, name, none], n) => {
    const x = 12, top = 12 + n * (ch + gap), col = SPORT[sport], [unit, say] = units[sport]
    const list = data.pace.filter(a => a.sport === sport).map(a => ({ ...a, t: (Date.parse(a.start + "Z") - from) / span }))
      .filter(a => a.t >= 0 && a.t <= 1).sort((a, b) => a.t - b.t)
    box(c, x, top, cw, ch, 16, color(col, 0.17))
    sportPicture(c, sport, x + 12, top + 13, 17, color(col))
    text(c, name, x + 35, top + 13, 60, Font.semiboldSystemFont(14), color(INK))
    if (!list.length) return text(c, none + " in the last 4 weeks", x + 100, top + ch / 2 - 9, cw - 112, Font.mediumSystemFont(13), color(GRAY), "center")

    // The average over all of the distance, so a long workout counts for more than a short one.
    const mean = list.reduce((a, p) => a + p.dist, 0) / list.reduce((a, p) => a + p.dist / p.speed, 0)
    text(c, say(mean), x + 12, top + 41, 96, Font.boldRoundedSystemFont(28), color(INK))
    text(c, data.stale ? staleNote(data) : `avg ${unit}`, x + 12, top + 76, 96, Font.regularSystemFont(12), color(GRAY))

    // Higher is faster. Pace is plotted as pace, speed as speed.
    const isSpeed = sport === "bike", val = p => isSpeed ? p.speed : -1 / p.speed, back = v => isSpeed ? v : -1 / v, all = list.map(val)
    const mid = (Math.max(...all) + Math.min(...all)) / 2, half = Math.max((Math.max(...all) - Math.min(...all)) * 0.6, Math.abs(mid) * 0.06)
    const x0 = x + 146, x1 = x + cw - 16, y1 = top + 17, y0 = top + ch - 28, f = Font.regularSystemFont(10)
    const px = t => x0 + (x1 - x0) * t, py = v => (y0 + y1) / 2 - (v - mid) / half * (y0 - y1) / 2
    for (const v of [mid + half, mid, mid - half]) {
      line(c, [[x0, py(v)], [x1, py(v)]], 0.7, color(INK, 0.14))
      text(c, say(back(v)), x0 - 40, py(v) - 6.5, 34, f, color(GRAY), "right")
    }
    const label = i => { const d = utc(day(i)); return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}` }
    text(c, label(-27), x0, y0 + 6, 50, f, color(GRAY))
    text(c, label(-13), (x0 + x1) / 2 - 25, y0 + 6, 50, f, color(GRAY), "center")
    text(c, "Today", x1 - 50, y0 + 6, 50, f, color(GRAY), "right")

    const pts = list.map(p => [px(p.t), py(val(p))]), last = pts.length - 1
    if (last > 0) {
      shape(c, [...pts, [pts[last][0], y0], [pts[0][0], y0]], color(col, 0.22))
      // One piece at a time: a sharp turn in a single line would grow a spike.
      for (let i = 1; i <= last; i++) line(c, [pts[i - 1], pts[i]], 2, color(col))
    }
    pts.forEach(([a, b], i) => {
      const r = i === last ? 4 : 2.8
      c.setFillColor(color(i === last ? INK : col))
      c.fillEllipse(new Rect(a - r, b - r, r * 2, r * 2))
    })
  })
  return c.getImage()
}

// The widgets, by the word that picks them.
const DRAW = { sleep: drawSleep, overview: drawOverview, overviewLarge: drawOverviewLarge, load: drawLoad, performance: drawPerformance, performanceLarge: drawPerformanceLarge, pace: drawPace }
const sizeOf = kind => kind === "pace" || kind.endsWith("Large") ? "large" : "medium"

// ----- Widget
function notice(words) {
  const w = dark(), t = w.addText(words)
  t.font = Font.semiboldSystemFont(13)
  t.textColor = color(INK)
  t.minimumScaleFactor = 0.7
  return w
}

async function build(kind, force, tapped) {
  let w
  try {
    const data = await getData(force, kind, tapped)
    w = dark()
    w.setPadding(0, 0, 0, 0)
    // A tap gets the latest data, and shows how new it is until the next refresh. Scriptable before 1.8 has no such taps.
    const all = w.addStack(), image = all.addImage(DRAW[kind](tapped ? { ...data, stale: true } : data))
    all.backgroundColor = color(INK, 0.01)   // without a background, a stack may not take taps
    if (typeof all.setAction === "function") all.setAction("Get the latest from Garmin", { id: "refresh" })
    image.applyFittingContentMode()
    image.centerAlignImage()
  } catch (e) {
    w = notice(e.message)
  }
  // Steps and Body Battery change all day. iOS decides when it really refreshes, and never sooner than this.
  w.refreshAfterDate = new Date(Date.now() + (kind.startsWith("overview") ? 15 : 30) * MINUTE)
  return w
}

// Draws each widget once with made-up numbers, and throws if anything is wrong.
function check() {
  const list = (f, n) => Array.from({ length: n }, (_, i) => f(day(i - n + 1), i))
  const full = {
    at: Date.now(),
    sleep: list((calendarDate, i) => ({ calendarDate, sleepTimeSeconds: 27000 + i * 600, deepSleepSeconds: 5000, lightSleepSeconds: 15000, remSleepSeconds: 7000, sleepScores: { overall: { value: 55 + i * 7 } } }), 7),
    days: [{ calendarDate: day(0), movement: { steps: { value: 6000, goal: 9000 } }, heartRate: { restingValue: 50 }, bodyBattery: { latestValue: 40, chargedValue: 60 } }],
    training: Object.keys(SPORT).map(sport => ({ date: day(0), sport, sec: 3000 })),
    load: list((date, i) => ({ date, v: i % 3 * 60 }), 55),
    pace: ["swim", "bike", "run"].flatMap((sport, n) => list((date, i) => ({ sport, speed: n * 3 + 1 + i % 4 / 9, dist: 2000, long: 2000, start: date + "T07:00:00" }), 28 - n * 27 / 2 | 0)),
  }
  const none = { at: Date.now(), sleep: [], days: [], training: null, load: [], pace: [] }
  for (const kind in DRAW) for (const data of [full, none, { ...full, stale: true }]) if (!DRAW[kind](data)) throw new Error("No picture for " + kind)
  if (!(loadDays(full.load)[27].acute > 0) || !sportOf("lap_swimming")) throw new Error("Wrong numbers")
  notice("Test")
}
return { build, check, notice, sizeOf }
})()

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
  a.message = "Paste your key from Garmin's Personal API page. It stays on this device and is sent only to Garmin.\n\nNo key yet? Open the page, create one and copy it. Garmin shows it only once. Then run TriGlance again and choose " + (hasKey() ? "Replace Garmin key." : "Connect Garmin.")
  a.addSecureTextField("Key")
  a.addAction("Save")
  a.addAction("Open Garmin's key page")
  a.addCancelAction("Cancel")
  const n = await a.present()
  if (n < 0) return
  if (n === 1) return Safari.open(KEY_PAGE)
  const typed = a.textFieldValue(0).trim()
  if (!typed) return
  Keychain.set(KEY, typed)
  if (Keychain.contains(TOKEN)) Keychain.remove(TOKEN)
  await showGarmin()
}
async function offerGarmin() {
  const a = new Alert()
  a.title = "Do you use Garmin?"
  a.message = "This is optional. With your own Garmin key, TriGlance checks off your workouts and adds widgets for sleep, your day, training load, performance and pace. You can also connect it later."
  a.addAction("Connect Garmin")
  a.addCancelAction("Not now")
  if (await a.present() === 0) await askKey()
}
async function showGarmin() {
  const g = await loadGarmin(false, true), list = settings.calendarId ? matched(await readPlan(false), g.list) : []
  const lines = g.list.map(a => SHORT[(a.d + 3) % 7] + " " + SPORTS[a.sport].name + ": " + [span(Math.max(1, Math.round(a.sec / 60))), distanceOf(a.sport, a.meters)].filter(Boolean).join(", "))
  const done = list.filter(w => w.auto).map(w => SHORT[(w.d + 3) % 7] + " " + w.title)
  await tell(g.error ? "Garmin didn't load" : "Garmin this week", [g.error || "", "Recorded:\n" + (lines.join("\n") || "Nothing yet"), "Checked off:\n" + (done.join("\n") || "Nothing yet")].filter(Boolean).join("\n\n"))
}
async function checkUpdates() {
  const said = await app.update()
  const words = said === "new" ? "The widget shows the new version at its next refresh." : said === "same" ? "You have the latest version." : said
  await tell(said === "new" ? "Updated" : said === "same" ? "Up to date" : "No update now", words + (app.version ? "\n\nVersion " + app.version() : ""))
}

// Puts a copy of TriGlance.js in Scriptable's list for each widget, so that people pick it under Script and type nothing.
// The Garmin ones need a key. TriGlance itself also shows the calendar widget, and its menu holds the settings.
const COPIES = ["TriGlance Calendar", ...(hasKey() ? ["TriGlance Sleep", "TriGlance Overview", "TriGlance Load", "TriGlance Performance", "TriGlance Pace"] : [])]
function addCopies() {
  const own = Script.name() + ".js"
  for (const from of ["iCloud", "local"]) {
    let files, dir, text
    try {
      files = FileManager[from]()
      dir = files.documentsDirectory()
      if (!files.fileExists(files.joinPath(dir, own))) continue
      text = files.readString(files.joinPath(dir, own))
    } catch (e) { continue }
    if (!text || !text.includes("triglance-core.js")) continue
    const kept = []
    for (const name of COPIES) {
      const path = files.joinPath(dir, name + ".js")
      if (name + ".js" === own) continue
      if (files.fileExists(path) && !files.readString(path).includes("triglance-core.js")) kept.push(name)  // someone else's script
      else files.writeString(path, text)
    }
    return "In Edit Widget, tap Script and pick " + COPIES.filter(n => !kept.includes(n)).join(", ") + ". Leave Parameter empty." + (kept.length ? "\n\nNot added, because you already have another script with that name: " + kept.join(", ") + "." : "")
  }
  return ""
}
async function showCopies() {
  const added = addCopies()
  await tell(added ? "Added" : "Not added", added || "This script's file wasn't found. You can still pick this script in Edit Widget, and type sleep, overview, load, performance or pace as the Parameter for the Garmin widgets.")
}

async function choose(title, words, items, close) {
  const a = new Alert()
  a.title = title
  a.message = words
  for (const [name] of items) a.addAction(name)
  a.addCancelAction(close)
  const n = await a.presentSheet()
  if (n >= 0) await items[n][1]()
}
async function previews() {
  const portrait = typeof new ListWidget().presentExtraLargePortrait === "function"
  const garmin = (name, kind) => [name, async () => { const w = await garminWidgets.build(kind, true); await (garminWidgets.sizeOf(kind) === "large" ? w.presentLarge() : w.presentMedium()) }]
  await choose("Preview", "", [["Calendar, medium", async () => (await buildWorkout("medium", "")).presentMedium()],
    ["Calendar, large", async () => (await buildWorkout("large", "")).presentLarge()],
    ...(Device.isPad() ? [["Calendar, extra large", async () => (await buildWorkout("extraLarge", "")).presentExtraLarge()]] :
      portrait ? [["Calendar, extra large", async () => (await buildWorkout("extraLargePortrait", "")).presentExtraLargePortrait()]] : []),
    ...(hasKey() ? [garmin("Sleep", "sleep"), garmin("Overview, medium", "overview"), garmin("Overview, large", "overviewLarge"), garmin("Training load", "load"), garmin("Performance, medium", "performance"), garmin("Performance, large", "performanceLarge"), garmin("Pace", "pace")] : [])], "Close")
}
async function menu() {
  const r = race(), key = hasKey()
  await choose("TriGlance", [r ? r.lead + " " + r.rest : "", app.version ? "Version " + app.version() : ""].filter(Boolean).join("\n"), [
    ...(settings.calendarId ? [["Open my workouts", () => openPage(TODAY)]] : []), ["Preview a widget", previews], ["Add widgets to the Script list", showCopies],
    ["Change race", chooseRace], [settings.calendarId ? "Change calendar" : "Choose calendar", chooseCalendar],
    ...(key ? [["Garmin this week", showGarmin], ["Replace Garmin key", askKey]] : [["Connect Garmin", askKey]]),
    ...(app.update ? [["Check for updates", checkUpdates]] : [])], "Close")
}
// The first run: the calendar, the race, and Garmin for those who want it.
async function setUp() {
  if (await chooseCalendar()) await chooseRace()
  if (!hasKey()) await offerGarmin()
  settings.ready = true
  save()
  if (settings.calendarId) await (await buildWorkout("large", "")).presentLarge()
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
  garminWidgets.check()
  return true
}
// Which widget: the Parameter says so, or the name of the script, such as "TriGlance Sleep". Otherwise, as in "TriGlance Calendar", it is the workout.
const pickFrom = words => (String(words || "").toLowerCase().match(/\b(sleep|overview|load|performance|pace)\b/) || [""])[0]
if (config.runsInWidget || config.runsInAccessoryWidget) {
  const family = config.widgetFamily || "large", typed = String(args.widgetParameter || "").trim()
  let kind = typed ? pickFrom(typed) : pickFrom(Script.name())
  if (family.startsWith("accessory")) {
    let all = []
    try { all = marked(await loadWorkouts()) } catch (e) {}
    Script.setWidget(drawLockScreen(all, family))
  } else if (kind) {
    const both = kind === "overview" || kind === "performance"
    if (both && family === "large") kind += "Large"
    const sizes = both ? "medium or large" : garminWidgets.sizeOf(kind)
    Script.setWidget(family === garminWidgets.sizeOf(kind) ? await garminWidgets.build(kind, false, !!(args.widgetAction && args.widgetAction.id)) : garminWidgets.notice(`Pick the ${sizes} size for this widget.`))
  } else Script.setWidget(await buildWorkout(family, typed, args.widgetAction && args.widgetAction.id))
} else {
  const asked = Number((args.queryParameters || {}).view)
  if (!settings.calendarId && !settings.ready) await setUp()
  else if (asked && settings.calendarId) await openPage(asked)
  else await menu()
}
}
// END OF TRIGLANCE
