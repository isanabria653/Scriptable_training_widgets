// GARMIN-WIDGETS 1
// DISCLAIMER: this code was created with Claude Code, Anthropic's AI coding tool. Use it at your own risk.
// PRIVACY: your Garmin key and your data stay on this device. Nothing is reported to the author, Claude or anyone else.
// It connects only to GitHub, to download updates, and to Garmin, with your own key.
// The shared part of the Garmin widgets for Scriptable. The small starter script loads this file and keeps it up to date.
// It holds no personal details. Widget Parameters: sleep, overview, load. All are medium size.
module.exports.run = async app => {
const HOST = "https://personal.connectapi.garmin.com"
const KEY = "garmin_personal_api_key"
const TOKEN = "garmin_personal_api_token"
const W = 364, H = 170                     // drawing size, scaled to fit your iPhone

const INK = "#FFFFFF", GRAY = "#AEAEB2"
const GREEN = "#30D158", BLUE = "#3B8CFF", ORANGE = "#F08200", RED = "#E5484D"
const STAGE = { deep: "#1D55B8", light: "#3B8CFF", rem: "#B65BD6" }
const SPORT = { swim: "#3B8CFF", bike: "#2BB24C", run: "#F08200", lift: "#E5484D" }

// ---------- Garmin ----------
async function call(path, auth, method = "GET") {
  const r = new Request(HOST + path)
  r.method = method
  r.timeoutInterval = 15
  r.headers = { Authorization: auth, Accept: "*/*" }
  const text = await r.loadString()
  const status = r.response.statusCode
  if (status < 200 || status > 299) {
    const e = new Error("Garmin answered " + status)
    e.status = status
    throw e
  }
  return text
}

async function getToken(fresh) {
  if (!fresh && Keychain.contains(TOKEN)) {
    const saved = JSON.parse(Keychain.get(TOKEN))
    if (Date.now() - saved.at < 20 * 3600000) return saved.token
  }
  if (!Keychain.contains(KEY)) throw new Error("No Garmin key yet. Open Scriptable and run this script.")
  try {
    const token = (await call("/personalapitoken-service/personal-api/personal-api-key/token",
      "ApiKey " + Keychain.get(KEY), "POST")).trim()
    Keychain.set(TOKEN, JSON.stringify({ token, at: Date.now() }))
    return token
  } catch (e) {
    if (e.status === 401 || e.status === 403) throw new Error("Garmin key not accepted. Run this script in Scriptable to replace it.")
    throw e
  }
}

function day(offset) {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  const two = n => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
}

async function download(kind) {
  let token = await getToken(false)
  const get = async path => {
    let text
    try {
      text = await call(path, "Bearer " + token)
    } catch (e) {
      if (e.status !== 401) throw e
      token = await getToken(true)
      text = await call(path, "Bearer " + token)
    }
    return text ? JSON.parse(text) : null
  }
  if (kind === "load") return { at: Date.now(), load: await getLoads(get) }
  const from = day(-6), to = day(0), range = `?startDate=${from}&endDate=${to}`
  const sleep = await get("/sleep-service/sleep/dailySleepSummariesByDate" + range)
  const days = await get("/usersummary-service/v2/dailysummaries" + range)
  let training = null
  try {
    // Legs of a triathlon come one by one, so that each counts for its own sport.
    training = trainingOf(await get("/activitylist-service/activities/search/activities" +
      `?start=0&limit=99&excludeChildren=false&startDate=${monday()}&endDate=${to}`) || [])
  } catch (e) {}
  return { at: Date.now(), sleep: sleep || [], days: days?.data || [], training }
}

// The week starts on Monday.
const monday = () => day(-((new Date().getDay() + 6) % 7))

function sportOf(key) {
  if (/transition|motor/.test(key)) return null
  if (/swim/.test(key)) return "swim"
  if (/cycling|biking|bike|cyclocross|bmx|(^|_)ride/.test(key)) return "bike"
  if (/run/.test(key)) return "run"
  if (/strength/.test(key)) return "lift"
  return null
}

// Swim, bike, run and lift only. Walks and other activities do not count.
function trainingOf(list) {
  const parents = new Set(list.map(a => a.parentId).filter(Boolean))
  return list.filter(a => !parents.has(a.activityId) && a.duration > 0)
    .map(a => ({ date: String(a.startTimeLocal || "").slice(0, 10), sport: sportOf(String(a.activityType?.typeKey || "").toLowerCase()), sec: a.duration }))
    .filter(a => a.sport)
}

// Garmin's load for each workout, for the 28 days of the chart and the 27 days that the first of them looks back on.
async function getLoads(get) {
  const size = 99, all = []
  for (let page = 0; page < 5; page++) {
    const list = await get("/activitylist-service/activities/search/activities" +
      `?start=${page * size}&limit=${size}&excludeChildren=false&startDate=${day(-54)}&endDate=${day(0)}`) || []
    all.push(...list)
    if (list.length < size) break
  }
  // A triathlon has a load as a whole or for each leg: count it once.
  const has = a => a.activityTrainingLoad > 0
  const legs = new Set(all.filter(a => a.parentId && has(a)).map(a => a.parentId))
  return all.filter(a => has(a) && !legs.has(a.activityId))
    .map(a => ({ date: String(a.startTimeLocal || "").slice(0, 10), v: a.activityTrainingLoad }))
}

// The last good download is kept on the phone, for when there is no connection.
async function getData(force, kind) {
  const fm = FileManager.local()
  const file = fm.joinPath(fm.documentsDirectory(), kind === "load" ? "garmin-load-cache.json" : "garmin-widgets-cache.json")
  let old = null
  try { if (fm.fileExists(file)) old = JSON.parse(fm.readString(file)) } catch (e) {}
  if (!force && old && (old.load || old.training !== undefined) && Date.now() - old.at < 10 * 60000) return old
  try {
    const data = await download(kind)
    fm.writeString(file, JSON.stringify(data))
    return data
  } catch (e) {
    if (old && !force) return { ...old, stale: true }
    throw e
  }
}

// ---------- Drawing ----------
const color = (hex, alpha = 1) => new Color(hex, alpha)
const isNum = v => typeof v === "number" && isFinite(v)
const hm = sec => { const m = Math.round(sec / 60); return `${Math.floor(m / 60)}h ${m % 60}m` }
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const utc = iso => new Date(iso + "T00:00:00Z")
const HOUR12 = /[ap]\.?m/i.test(new Date().toLocaleTimeString())

function clock(min) {
  const m = ((Math.round(min) % 1440) + 1440) % 1440, h = Math.floor(m / 60)
  return `${HOUR12 ? h % 12 || 12 : h}:${String(m % 60).padStart(2, "0")}`
}

function newCanvas() {
  const c = new DrawContext()
  c.size = new Size(W, H)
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

// ---------- Sleep: last night, with a small week beside it ----------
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

// ---------- Overview: four tiles ----------
function drawOverview(data) {
  const c = newCanvas()
  const d = data.days.filter(x => x.calendarDate && isNum(x.movement?.steps?.value))
    .sort((a, b) => a.calendarDate < b.calendarDate ? 1 : -1)[0]
  const date = d?.calendarDate || day(0), u = utc(date)
  const s = forDay(data.sleep, date)

  text(c, `${WEEKDAYS[u.getUTCDay()]}, ${MONTHS[u.getUTCMonth()]} ${u.getUTCDate()}`, 16, 11, 150, Font.semiboldSystemFont(15), color(INK))
  const rest = d?.heartRate?.restingValue
  const note = data.stale ? staleNote(data) : isNum(rest) ? `Resting HR ${rest}` : ""
  text(c, note, 200, 12, 148, Font.mediumRoundedSystemFont(13), color(GRAY), "right")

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
  return c.getImage()
}

// ---------- Training load: four weeks, as in Garmin Connect ----------
// Garmin publishes no formula, so this is an estimate, fitted to a chart in Garmin Connect:
// acute = the last 10 days, each counting a tenth less than the day after it, scaled to a week.
// chronic = an average week over the last 28 days. Optimal = 0.8 to 1.5 times chronic.
function loadDays(list) {
  const sum = {}
  for (const a of list) sum[a.date] = (sum[a.date] || 0) + a.v
  const on = i => sum[day(i)] || 0
  return Array.from({ length: 28 }, (_, n) => {
    let acute = 0, chronic = 0
    for (let k = 0; k < 10; k++) acute += on(n - 27 - k) * (10 - k) / 10 * 7 / 5.5
    for (let k = 0; k < 28; k++) chronic += on(n - 27 - k) / 4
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

  const [word, hue] = !now.chronic ? ["No status", GRAY] : ratio < 0.8 ? ["Low", BLUE] : ratio < 1.5 ? ["Optimal", GREEN] : ratio < 2 ? ["High", ORANGE] : ["Very high", RED]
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

const DRAW = { sleep: drawSleep, overview: drawOverview, load: drawLoad }

// ---------- Widget ----------
function frame() {
  const w = new ListWidget()
  const g = new LinearGradient()
  g.colors = [color("#1F1F1F"), color("#0D0D0D")]
  g.locations = [0, 1]
  w.backgroundGradient = g
  return w
}

function messageWidget(message) {
  const w = frame()
  const t = w.addText(message)
  t.font = Font.semiboldSystemFont(13)
  t.textColor = color(INK)
  t.minimumScaleFactor = 0.7
  return w
}

async function build(kind, force) {
  let w
  try {
    const data = await getData(force, kind)
    w = frame()
    w.setPadding(0, 0, 0, 0)
    const image = w.addImage(DRAW[kind](data))
    image.applyFittingContentMode()
    image.centerAlignImage()
  } catch (e) {
    w = messageWidget(e.message)
  }
  w.refreshAfterDate = new Date(Date.now() + 30 * 60000)
  return w
}

async function askKey() {
  const a = new Alert()
  a.title = "Garmin key"
  a.message = "Paste your Garmin Personal API key. It stays on this device and is sent only to Garmin.\n\nNo key yet? Create one on Garmin's website and copy it. Garmin shows it only once."
  a.addSecureTextField("API key")
  a.addAction("Save")
  a.addAction("Open Garmin's key page")
  a.addCancelAction("Cancel")
  const pick = await a.present()
  if (pick === -1) return
  if (pick === 1) return Safari.open("https://connect.garmin.com/app/settings/personalApiToken")
  const typed = a.textFieldValue(0).trim()
  if (!typed) return
  Keychain.set(KEY, typed)
  if (Keychain.contains(TOKEN)) Keychain.remove(TOKEN)
}

// Draws each widget once with made-up numbers, so that a broken version is never put in place.
if (app.check) {
  const list = (f, n) => Array.from({ length: n }, (_, i) => f(day(i - n + 1), i))
  const full = {
    at: Date.now(),
    sleep: list((calendarDate, i) => ({ calendarDate, sleepTimeSeconds: 27000 + i * 600, deepSleepSeconds: 5000, lightSleepSeconds: 15000, remSleepSeconds: 7000, sleepScores: { overall: { value: 55 + i * 7 } } }), 7),
    days: [{ calendarDate: day(0), movement: { steps: { value: 6000, goal: 9000 } }, heartRate: { restingValue: 50 }, bodyBattery: { latestValue: 40, chargedValue: 60 } }],
    training: Object.keys(SPORT).map(sport => ({ date: day(0), sport, sec: 3000 })),
    load: list((date, i) => ({ date, v: i % 3 * 60 }), 55),
  }
  const none = { at: Date.now(), sleep: [], days: [], training: null, load: [] }
  for (const kind in DRAW) for (const data of [full, none, { ...full, stale: true }]) if (!DRAW[kind](data)) throw new Error("No picture for " + kind)
  if (!(loadDays(full.load)[27].acute > 0) || !sportOf("lap_swimming")) throw new Error("Wrong numbers")
  messageWidget("Test")
  return true
}

const wanted = String(args.widgetParameter || "").trim().toLowerCase()
if (config.runsInWidget) {
  Script.setWidget(config.widgetFamily === "medium"
    ? await build(DRAW[wanted] ? wanted : "overview", false)
    : messageWidget("Pick the medium size for this widget."))
} else {
  if (!Keychain.contains(KEY)) await askKey()
  if (!Keychain.contains(KEY)) return
  const a = new Alert()
  a.title = "Garmin widgets"
  a.message = "Version " + app.version()
  for (const name of ["Preview sleep", "Preview overview", "Preview load", "Check for updates", "Replace Garmin key"]) a.addAction(name)
  a.addCancelAction("Close")
  const pick = await a.presentSheet()
  const kind = ["sleep", "overview", "load"][pick]
  if (kind) await (await build(kind, true)).presentMedium()
  if (pick === 3) {
    const said = await app.update(), b = new Alert()
    b.title = said === "new" ? "Updated" : said === "same" ? "Up to date" : "Not updated"
    b.message = said === "new" ? "You now have version " + app.version() + ". Your widgets change at their next refresh." : said === "same" ? "You have the newest version." : said
    b.addAction("OK")
    await b.present()
  }
  if (pick === 4) await askKey()
}
}
// END OF GARMIN-WIDGETS
