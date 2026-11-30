// Jyotish engine for the browser, a line-for-line port of tools/engine/jyotish.py.
// Sidereal positions with the Lahiri ayanamsa, whole-sign houses from the lagna, nakshatra and
// pada, Navamsa, Dasamsa, Vimshottari dasha, natural dignity, combustion, drishti and the chara
// karakas. Positions come from the Swiss Ephemeris compiled to WebAssembly (Moshier model, no files).
import { SwissEphemeris, Planet, LunarPoint, CalculationFlag, HouseSystem, SiderealMode } from './vendor/swisseph-browser.js';
import * as T from './data.js';

export const { SIGNS, SIGNS_EN, NAKS, DASHA_ORDER, DASHA_YEARS, GRAHAS, DEV, DEV_FULL, LORD, OWN, EXALT, MOOLA, FRIENDS, ENEMIES, COMBUST, COMBUST_RETRO, SPECIAL_DRISHTI, KARAKA_NAMES, ORD } = T;
export const NAK_LORDS = [...DASHA_ORDER, ...DASHA_ORDER, ...DASHA_ORDER];
export const YEAR_DAYS = 365.25;
export const DAY_MS = 86400000;
const BODY = { Surya: Planet.Sun, Chandra: Planet.Moon, Mangal: Planet.Mars, Budha: Planet.Mercury, Guru: Planet.Jupiter, Shukra: Planet.Venus, Shani: Planet.Saturn };
const FLAGS = CalculationFlag.MoshierEphemeris | CalculationFlag.Sidereal | CalculationFlag.Speed;
const TITHIS = ['Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami', 'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi'];

let swe = null;

/** Load the ephemeris once. `wasmUrl` overrides where swisseph.wasm is fetched from. */
export async function init(wasmUrl) {
  if (swe) return swe;
  const s = new SwissEphemeris();
  const log = console.log; console.log = () => {};  // the wrapper announces itself; the app does not
  try { await s.init(wasmUrl); } finally { console.log = log; }
  s.setSiderealMode(SiderealMode.Lahiri, 0, 0);
  swe = s;
  return s;
}
export const ready = () => swe !== null;

// ---- naive date-times: a Date whose UTC fields hold the local wall clock, like Python's naive datetime ----
export const naive = (y, m, d, H = 0, M = 0, S = 0) => new Date(Date.UTC(y, m - 1, d, H, M, S));
export function parseNaive(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(String(s).trim());
  if (!m) throw new Error('date not understood: ' + s);
  return naive(+m[1], +m[2], +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
}
export function today() { const n = new Date(); return naive(n.getFullYear(), n.getMonth() + 1, n.getDate()); }
export function nowNaive() { const n = new Date(); return naive(n.getFullYear(), n.getMonth() + 1, n.getDate(), n.getHours(), n.getMinutes(), n.getSeconds()); }
export const addDays = (d, days) => new Date(d.getTime() + days * DAY_MS);
export const dateOnly = (d) => naive(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n) => String(n).padStart(2, '0');
/** The subset of strftime the app uses, on naive dates. */
export function fmt(d, f) {
  const M = {
    '%Y': String(d.getUTCFullYear()), '%y': pad(d.getUTCFullYear() % 100), '%m': pad(d.getUTCMonth() + 1), '%d': pad(d.getUTCDate()), '%-d': String(d.getUTCDate()),
    '%b': MONTHS[d.getUTCMonth()], '%H': pad(d.getUTCHours()), '%M': pad(d.getUTCMinutes()), '%S': pad(d.getUTCSeconds()),
  };
  return f.replace(/%-?[A-Za-z]/g, (t) => (t in M ? M[t] : t));
}
export const round4 = (x) => Math.round(x * 1e4) / 1e4;
const round2 = (x) => Math.round(x * 1e2) / 1e2;
const round3 = (x) => Math.round(x * 1e3) / 1e3;
const round6 = (x) => Math.round(x * 1e6) / 1e6;
const norm = (x) => ((x % 360) + 360) % 360;

/** Degrees within a sign as 14°10′. */
export function dms(x) {
  let d = Math.trunc(x); let m = Math.round((x - d) * 60);
  if (m === 60) { d += 1; m = 0; }
  return `${d}°${pad(m)}′`;
}

export function jdUT(local, tzHours) {
  const u = new Date(local.getTime() - tzHours * 3600000);
  return swe.julianDay(u.getUTCFullYear(), u.getUTCMonth() + 1, u.getUTCDate(), u.getUTCHours() + u.getUTCMinutes() / 60 + u.getUTCSeconds() / 3600);
}

/** Sidereal longitude and daily speed of one graha, true node for Rahu. */
export function calc(jd, g) {
  if (g === 'Rahu' || g === 'Ketu') {
    const r = swe.calculatePosition(jd, LunarPoint.TrueNode, FLAGS);
    return { lon: g === 'Rahu' ? norm(r.longitude) : norm(r.longitude + 180), speed: r.longitudeSpeed };
  }
  const x = swe.calculatePosition(jd, BODY[g], FLAGS);
  return { lon: norm(x.longitude), speed: x.longitudeSpeed };
}
export const moonLon = (jd) => calc(jd, 'Chandra').lon;
export const sunLon = (jd) => calc(jd, 'Surya').lon;
export function positions(jd) { const out = {}; for (const g of GRAHAS) out[g] = calc(jd, g); return out; }

export function place(lon) {
  lon = norm(lon);
  const s = Math.floor(lon / 30), deg = lon - s * 30;
  const n = Math.floor(lon / (360 / 27)), pada = Math.floor((lon % (360 / 27)) / (360 / 108)) + 1;
  const d9 = (s * 9 + Math.floor(deg * 9 / 30)) % 12;
  const part10 = Math.floor(deg * 10 / 30);
  const d10 = s % 2 === 0 ? (s + part10) % 12 : (s + 8 + part10) % 12;
  return { lon: round4(lon), sign: s, signName: SIGNS[s], deg: round4(deg), degText: dms(deg), nak: n, nakName: NAKS[n], pada, nakLord: NAK_LORDS[n], d9, d9Name: SIGNS[d9], d10, d10Name: SIGNS[d10] };
}

export function dignity(g, p) {
  if (g === 'Rahu' || g === 'Ketu') return `${LORD[p.sign]}'s sign`;
  const s = p.sign, deg = p.deg, ex = EXALT[g];
  if (s === ex[0]) return 'Uccha' + (Math.abs(deg - ex[1]) < 1 ? ', at the deep point' : '');
  if (s === (ex[0] + 6) % 12) return 'Neecha' + (Math.abs(deg - ex[1]) < 1 ? ', at the deep point' : '');
  const mt = MOOLA[g];
  if (s === mt[0] && mt[1] <= deg && deg < mt[2]) return 'Moolatrikona';
  if (OWN[g].includes(s)) return 'Own sign';
  const lord = LORD[s];
  if (FRIENDS[g].includes(lord)) return `Friend's sign, ${lord}'s`;
  if (ENEMIES[g].includes(lord)) return `Enemy's sign, ${lord}'s`;
  return `Neutral sign, ${lord}'s`;
}

/** Mahadasha list with antardashas, and the running pair at `now`. */
export function vimshottari(moonLon, birth, now = null) {
  const span = 360 / 27;
  const n = Math.floor(moonLon / span), frac = (moonLon % span) / span;
  const lord = NAK_LORDS[n], i = DASHA_ORDER.indexOf(lord);
  const elapsed = frac * DASHA_YEARS[lord];
  const start = new Date(birth.getTime() - elapsed * YEAR_DAYS * DAY_MS);
  const mahas = []; let t = start;
  for (let k = 0; k < 9; k++) {
    const L = DASHA_ORDER[(i + k) % 9], yrs = DASHA_YEARS[L];
    const end = new Date(t.getTime() + yrs * YEAR_DAYS * DAY_MS);
    const antars = []; let a = t;
    for (let j = 0; j < 9; j++) {
      const AL = DASHA_ORDER[(DASHA_ORDER.indexOf(L) + j) % 9];
      const ayrs = yrs * DASHA_YEARS[AL] / 120;
      const aend = new Date(a.getTime() + ayrs * YEAR_DAYS * DAY_MS);
      antars.push({ lord: AL, start: a, end: aend }); a = aend;
    }
    mahas.push({ lord: L, start: t, end, antars }); t = end;
  }
  now = now || nowNaive();
  let running = null;
  for (const m of mahas) if (m.start <= now && now < m.end) for (const a of m.antars) if (a.start <= now && now < a.end) running = { maha: m.lord, antar: a.lord, mahaEnd: m.end, antarEnd: a.end, antarStart: a.start };
  return { balanceLord: lord, balanceYears: round3(DASHA_YEARS[lord] - elapsed), mahas, running };
}

/** The chart. `local` is the naive birth date-time, `tz` hours east of UTC. */
export function compute(name, local, tz, lat, lon, now = null, node = 'true') {
  if (!swe) throw new Error('engine not initialised');
  const jd = jdUT(local, tz);
  const ayan = swe.getAyanamsa(jd);
  const pos = {};
  for (const g in BODY) { const x = swe.calculatePosition(jd, BODY[g], FLAGS); pos[g] = { lon: norm(x.longitude), speed: x.longitudeSpeed }; }
  const rahu = swe.calculatePosition(jd, node === 'true' ? LunarPoint.TrueNode : LunarPoint.MeanNode, FLAGS);
  const mean = swe.calculatePosition(jd, LunarPoint.MeanNode, FLAGS);
  pos.Rahu = { lon: norm(rahu.longitude), speed: rahu.longitudeSpeed };
  pos.Ketu = { lon: norm(rahu.longitude + 180), speed: rahu.longitudeSpeed };
  // houses: the Swiss Ephemeris subtracts the ayanamsa with nutation (the _ex variant), as swe_houses_ex does
  const hs = swe.calculateHouses(jd, lat, lon, HouseSystem.WholeSign);
  const ayanH = swe.getAyanamsaExUt(jd, CalculationFlag.MoshierEphemeris);
  const asc = place(hs.ascendant - ayanH), mc = place(hs.mc - ayanH);
  const planets = {}; const sun = pos.Surya.lon;
  for (const g of GRAHAS) {
    const p = place(pos[g].lon);
    p.speed = round4(pos[g].speed);
    p.retro = pos[g].speed < 0 && !['Surya', 'Chandra', 'Rahu', 'Ketu'].includes(g);
    p.house = ((p.sign - asc.sign) % 12 + 12) % 12 + 1;
    p.d9House = ((p.d9 - asc.d9) % 12 + 12) % 12 + 1;
    p.d10House = ((p.d10 - asc.d10) % 12 + 12) % 12 + 1;
    p.dignity = dignity(g, p);
    if (g in COMBUST) {
      const dist = Math.abs(norm(pos[g].lon - sun + 180) - 180);
      const lim = p.retro ? (COMBUST_RETRO[g] ?? COMBUST[g]) : COMBUST[g];
      p.combust = dist < lim; p.sunDistance = round2(dist);
    } else p.combust = false;
    planets[g] = p;
  }
  for (const g of GRAHAS) {  // drishti: who sees whom, whole-sign
    const seen = [];
    for (const o of GRAHAS) {
      if (o === g) continue;
      const off = ((planets[g].house - planets[o].house) % 12 + 12) % 12 + 1;
      if (off === 7 || (SPECIAL_DRISHTI[o] || []).includes(off)) seen.push(o);
    }
    planets[g].seenBy = seen;
    planets[g].withPlanets = GRAHAS.filter((o) => o !== g && planets[o].house === planets[g].house);
  }
  // chara karakas, eight-karaka scheme, Rahu counted from the end of its sign
  const kdeg = GRAHAS.filter((g) => g !== 'Ketu').map((g) => [g !== 'Rahu' ? planets[g].deg : 30 - planets.Rahu.deg, g]);
  kdeg.sort((a, b) => (b[0] - a[0]) || (a[1] < b[1] ? 1 : a[1] > b[1] ? -1 : 0));
  const karakas = {}; kdeg.forEach(([, g], i) => { karakas[KARAKA_NAMES[i]] = g; });
  const tithiN = Math.floor(norm(pos.Chandra.lon - sun) / 12) + 1;
  const paksha = tithiN <= 15 ? 'Shukla' : 'Krishna';
  const tithiIn = tithiN <= 15 ? tithiN : tithiN - 15;
  const tithi = `${paksha} ${tithiIn === 15 ? (paksha === 'Shukla' ? 'Purnima' : 'Amavasya') : TITHIS[tithiIn - 1]}`;
  const dasha = vimshottari(pos.Chandra.lon, local, now);
  return {
    name, birth: fmt(local, '%Y-%m-%d %H:%M'), tz, lat, lon, jdUT: round6(jd),
    ayanamsa: round4(ayan), ayanamsaText: dms(ayan), node, meanRahu: round4(norm(mean.longitude)),
    lagna: asc, mc, planets, karakas, tithi, dasha,
  };
}
