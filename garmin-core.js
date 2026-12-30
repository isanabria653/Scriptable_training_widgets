// GARMIN-WIDGETS 6
// DISCLAIMER: this code was created with Claude Code, Anthropic's AI coding tool. Use it at your own risk.
// PRIVACY: your Garmin key and your data stay on this device. Nothing is reported to the author, Claude or anyone else.
// It connects only to GitHub, to download updates, and to Garmin, with your own key.
// The shared part of the Garmin widgets for Scriptable. The small starter script loads this file and keeps it up to date.
// It holds no personal details. Widget Parameters: sleep, load (medium size), overview (medium or large), pace (large).
// With no Parameter, the name of the script says which one: "Garmin Sleep" is the sleep widget.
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
  if (kind === "pace") return { at: Date.now(), pace: await getPaces(get) }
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

async function getActivities(get, from) {
  const size = 99, all = []
  for (let page = 0; page < 5; page++) {
    const list = await get("/activitylist-service/activities/search/activities" +
      `?start=${page * size}&limit=${size}&excludeChildren=false&startDate=${from}&endDate=${day(0)}`) || []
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

// Garmin's load for each workout, for the 28 days of the chart and the 27 days that the first of them looks back on.
async function getLoads(get) {
  const all = await getActivities(get, day(-54))
  // A triathlon has a load as a whole or for each leg: count it once.
  const has = a => a.activityTrainingLoad > 0
  const legs = new Set(all.filter(a => a.parentId && has(a)).map(a => a.parentId))
  return all.filter(a => has(a) && !legs.has(a.activityId))
    .map(a => ({ date: String(a.startTimeLocal || "").slice(0, 10), v: a.activityTrainingLoad }))
}

// The last good download is kept on the phone, for when there is no connection.
async function getData(force, kind) {
  if (kind === "overviewLarge") {
    const data = await getData(force, "overview")
    try {
      const more = await getData(force, "load")
      return { ...data, load: more.load, at: Math.min(data.at, more.at), stale: data.stale || more.stale }
    } catch (e) { return data }
  }
  const fm = FileManager.local()
  const file = fm.joinPath(fm.documentsDirectory(), kind === "load" || kind === "pace" ? `garmin-${kind}-cache.json` : "garmin-widgets-cache.json")
  let old = null
  try { if (fm.fileExists(file)) old = JSON.parse(fm.readString(file)) } catch (e) {}
  if (!force && old && (old.load || old.pace || old.training !== undefined) && Date.now() - old.at < 10 * 60000) return old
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
}

// ---------- Large overview: the four tiles, this week by day and sport, and the training load ----------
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

// ---------- Pace: each swim, ride and run of four weeks ----------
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

function sportIcon(c, sport, x, y, s, col) {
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
    sportIcon(c, sport, x + 12, top + 13, 17, color(col))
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

const DRAW = { sleep: drawSleep, overview: drawOverview, overviewLarge: drawOverviewLarge, load: drawLoad, pace: drawPace }
const sizeOf = kind => kind === "pace" || kind === "overviewLarge" ? "large" : "medium"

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

// Puts one copy of the starter for each widget in Scriptable's list, so that you pick it under Script and type nothing.
const PICKS = ["Garmin Sleep", "Garmin Overview", "Garmin Load", "Garmin Pace"]
function addPicks() {
  const own = Script.name() + ".js"
  for (const from of ["iCloud", "local"]) {
    let fm, dir, text
    try {
      fm = FileManager[from]()
      dir = fm.documentsDirectory()
      if (!fm.fileExists(fm.joinPath(dir, own))) continue
      text = fm.readString(fm.joinPath(dir, own))
    } catch (e) { continue }
    if (!text || !text.includes("garmin-core.js")) continue
    const kept = []
    for (const name of PICKS) {
      const path = fm.joinPath(dir, name + ".js")
      if (name + ".js" === own) continue
      if (fm.fileExists(path) && !fm.readString(path).includes("garmin-core.js")) kept.push(name)  // someone else's script
      else fm.writeString(path, text)
    }
    return "In Edit Widget, tap Script and pick " + PICKS.filter(n => !kept.includes(n)).join(", ") + ". Leave Parameter empty." + (kept.length ? "\n\nNot added, because you already have another script with that name: " + kept.join(", ") + "." : "")
  }
  return ""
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
    pace: ["swim", "bike", "run"].flatMap((sport, n) => list((date, i) => ({ sport, speed: n * 3 + 1 + i % 4 / 9, dist: 2000, long: 2000, start: date + "T07:00:00" }), 28 - n * 27 / 2 | 0)),
  }
  const none = { at: Date.now(), sleep: [], days: [], training: null, load: [], pace: [] }
  for (const kind in DRAW) for (const data of [full, none, { ...full, stale: true }]) if (!DRAW[kind](data)) throw new Error("No picture for " + kind)
  if (!(loadDays(full.load)[27].acute > 0) || !sportOf("lap_swimming")) throw new Error("Wrong numbers")
  messageWidget("Test")
  return true
}

const typed = String(args.widgetParameter || "").trim().toLowerCase()
const wanted = DRAW[typed] ? typed : (Script.name().toLowerCase().match(/sleep|overview|load|pace/) || [""])[0]
if (config.runsInWidget) {
  let kind = DRAW[wanted] ? wanted : "overview"
  if (kind === "overview" && config.widgetFamily === "large") kind = "overviewLarge"
  const sizes = kind.startsWith("overview") ? "medium or large" : sizeOf(kind)
  Script.setWidget(config.widgetFamily === sizeOf(kind) ? await build(kind, false) : messageWidget(`Pick the ${sizes} size for this widget.`))
} else {
  if (!Keychain.contains(KEY)) await askKey()
  if (!Keychain.contains(KEY)) return
  const a = new Alert()
  a.title = "Garmin widgets"
  a.message = "Version " + app.version()
  for (const name of ["Preview sleep", "Preview overview", "Preview large overview", "Preview load", "Preview pace", "Add widgets to the Script list", "Check for updates", "Replace Garmin key"]) a.addAction(name)
  a.addCancelAction("Close")
  const pick = await a.presentSheet()
  const kind = ["sleep", "overview", "overviewLarge", "load", "pace"][pick]
  if (kind) {
    const w = await build(kind, true)
    await (sizeOf(kind) === "large" ? w.presentLarge() : w.presentMedium())
  }
  if (pick === 5) {
    const added = addPicks(), b = new Alert()
    b.title = added ? "Added" : "Not added"
    b.message = added || "This script's file wasn't found. You can still type the Parameter."
    b.addAction("OK")
    await b.present()
  }
  if (pick === 6) {
    const said = await app.update(), b = new Alert()
    b.title = said === "new" ? "Updated" : said === "same" ? "Up to date" : "Not updated"
    b.message = said === "new" ? "You now have version " + app.version() + ". Your widgets change at their next refresh." : said === "same" ? "You have the newest version." : said
    b.addAction("OK")
    await b.present()
  }
  if (pick === 7) await askKey()
}
}
// END OF GARMIN-WIDGETS
