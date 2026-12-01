// The app: routes, the onboarding form, charts kept on this phone, and the screens on the page.
// Everything runs in the browser; the Swiss Ephemeris wasm computes the charts, nothing leaves the device.
import * as E from './engine.js';
import * as G from './gochar.js';
import * as V from './screens.js';
import * as T from './transits.js';
import { RECORDS } from './data.js';

const BASE = new URL(document.baseURI).pathname.replace(/[^/]*$/, '');
const app = document.getElementById('app');
const DATE_FORMATS = ['%Y-%m-%d', '%d-%m-%Y', '%d/%m/%Y', '%d.%m.%Y', '%d %b %Y', '%d %B %Y', '%d-%b-%Y', '%b %d, %Y', '%B %d, %Y', '%Y/%m/%d', '%m/%d/%Y', '%d %m %Y', '%d %m %y'];
const TIME_FORMATS = ['%H:%M', '%H:%M:%S', '%I:%M %p', '%I:%M%p', '%I %p', '%H.%M', '%I.%M %p', '%H %M', '%H%M'];
const MONTHS_FULL = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const KEY = 'jyotish.yours.v1';
const memo = {};

// ---------- parsing, as tools/charts.py does it ----------

/** A small strptime: %Y %y %m %d %H %M %S %I %p %b %B and literals; whitespace in the format matches a run of it. */
export function strptime(s, f) {
  const res = {};
  const go = (i, k) => {
    if (k === f.length) return i === s.length;
    const ch = f[k], rest = s.slice(i);
    if (ch === '%') {
      const code = f[k + 1];
      if (code === 'Y') { const m = /^\d{4}/.exec(rest); if (!m) return false; res.Y = +m[0]; return go(i + 4, k + 2); }
      if (code === 'y') { const m = /^\d{2}/.exec(rest); if (!m) return false; const y = +m[0]; res.Y = y + (y < 69 ? 2000 : 1900); return go(i + 2, k + 2); }
      if ('mdHMSI'.includes(code)) {
        const lim = { m: [1, 12], d: [1, 31], H: [0, 23], M: [0, 59], S: [0, 61], I: [1, 12] }[code];
        for (const w of [2, 1]) {
          const m = new RegExp('^\\d{' + w + '}').exec(rest); if (!m) continue;
          const v = +m[0]; if (v < lim[0] || v > lim[1]) continue;
          res[code] = v; if (go(i + w, k + 2)) return true;
        }
        return false;
      }
      if (code === 'b' || code === 'B') {
        const low = rest.toLowerCase();
        for (let j = 0; j < 12; j++) for (const cand of [MONTHS_FULL[j], MONTHS_FULL[j].slice(0, 3)]) if (low.startsWith(cand)) { res.m = j + 1; if (go(i + cand.length, k + 2)) return true; }
        return false;
      }
      if (code === 'p') { const low = rest.toLowerCase(); for (const cand of ['am', 'pm']) if (low.startsWith(cand)) { res.p = cand; if (go(i + 2, k + 2)) return true; } return false; }
      return false;
    }
    if (ch === ' ') { if (!/\s/.test(s[i] || '')) return false; let j = i; while (/\s/.test(s[j] || '')) j++; return go(j, k + 1); }
    if (s[i] !== ch) return false;
    return go(i + 1, k + 1);
  };
  if (!go(0, 0)) return null;
  if (res.I !== undefined) res.H = res.I % 12 + (res.p === 'pm' ? 12 : 0);
  return res;
}

export function parseDate(s) {
  s = s.trim();
  for (const f of DATE_FORMATS) {
    const r = strptime(s, f);
    if (!r) continue;
    const d = new Date(Date.UTC(r.Y, r.m - 1, r.d));
    if (d.getUTCMonth() + 1 === r.m && d.getUTCDate() === r.d) return { Y: r.Y, m: r.m, d: r.d };
  }
  throw new Error(`date not understood: '${s}'`);
}

export function parseTime(s) {
  s = s.trim().toLowerCase().replaceAll('a.m.', 'am').replaceAll('p.m.', 'pm').replaceAll('hrs', '').trim();
  for (const f of TIME_FORMATS) { const r = strptime(s, f); if (r) return { H: r.H, M: r.M || 0, S: r.S || 0 }; }
  throw new Error(`time not understood: '${s}'`);
}

/** Hours east of UTC from 5.5, +05:30, -06:36:40 or an IANA zone name, at the local birth time. */
export function tzHours(tz, local) {
  const t = String(tz ?? '').trim();
  if (!t) return null;
  if (/^[+-]?\d+(\.\d+)?$/.test(t)) return parseFloat(t);
  const m = /^(?:utc|gmt)?\s*([+-])?(\d{1,2}):(\d{2})(?::(\d{2}))?$/i.exec(t);
  if (m) { const h = +m[2] + m[3] / 60 + (m[4] ? +m[4] : 0) / 3600; return m[1] === '-' ? -h : h; }
  return zoneOffsetHours(t, local);
}

function zoneOffsetHours(zone, local) {
  const dtf = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
  const wall = (ms) => { const p = {}; for (const x of dtf.formatToParts(new Date(ms))) p[x.type] = x.value; return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second); };
  let utc = local.getTime(); let off = wall(utc) - utc;
  utc = local.getTime() - off; off = wall(utc) - utc;
  return off / 3600000;
}

// ---------- the gazetteer: data/places.json as web/places.js, loaded the first time a city is typed ----------

let gazP = null;
/** The place table with an index by lower-case name; each name's places come biggest first, as the file is sorted. */
export function gazetteer() {
  if (!gazP) gazP = import('./places.js').then((m) => {
    const d = m.G, idx = new Map();
    d.keys = d.places.map((e) => e[0].toLowerCase());
    d.places.forEach((e, i) => { const k = d.keys[i], l = idx.get(k); if (l) l.push(e); else idx.set(k, [e]); });
    return { d, idx };
  });
  return gazP;
}
/** 'Aurangabad (Bihar)' -> ['aurangabad', ['bihar']]: the name, then the region words that may follow it. */
export function parts(s) {
  s = s.trim().toLowerCase().replaceAll('(', ',').replaceAll(')', '').replaceAll('-', ' ');
  const ps = s.split(',').map((p) => p.trim().replace(/\s+/g, ' ')).filter(Boolean);
  return [ps[0] || '', ps.slice(1)];
}
/** What tells two places of one name apart: the state in India, the country elsewhere. */
export const regionOf = (e, d) => (d.countries[e[5]][0] === 'IN' ? d.admins[e[4]] : d.countries[e[5]][1]);

/** [latitude, longitude, IANA zone] for a place name, with a region after a comma to tell namesakes apart. */
export async function lookup(place) {
  const [name, region] = parts(place);
  if (!name) return null;
  const { d, idx } = await gazetteer();
  const cands = idx.get(name);
  if (!cands) return null;
  if (region.length) {
    const want = region.join(' ');
    const m = cands.filter((e) => { const adm = d.admins[e[4]].toLowerCase(), [cc, country] = d.countries[e[5]]; return (adm && want.includes(adm)) || want.includes(country.toLowerCase()) || region.includes(cc.toLowerCase()); });
    if (m.length) return [m[0][1], m[0][2], d.tz[m[0][3]]];
  }
  const e = cands[0];
  return [e[1], e[2], d.tz[e[3]]];
}

/** Up to n {name, region} for what has been typed: by start of name, then by word, then anywhere, biggest first. */
export async function suggest(text, n = 5) {
  const key = parts(text)[0];
  if (!key) return [];
  const { d } = await gazetteer();
  const starts = [], words = [], within = [];
  for (let i = 0; i < d.places.length; i++) {
    const k = d.keys[i];
    if (k.startsWith(key)) starts.push(d.places[i]);
    else if (k.split(' ').some((w) => w.startsWith(key))) words.push(d.places[i]);
    else if (k.includes(key)) within.push(d.places[i]);
  }
  const out = [], seen = new Set();
  for (const e of [...starts, ...words, ...within]) {
    const r = regionOf(e, d), id = e[0] + '|' + r;
    if (seen.has(id)) continue;
    seen.add(id); out.push({ name: e[0], region: r });
    if (out.length === n) break;
  }
  return out;
}

export function slugOf(name) { return name.normalize('NFKD').replace(/[^\x00-\x7F]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }

// ---------- a chart from the form ----------

export async function computeFrom(q) {
  const name = (q.name || '').trim() || 'Chart';
  if (!(q.date || '').trim() || !(q.time || '').trim()) throw new Error('Date and time of birth are needed.');
  let timeText = q.time.trim();
  if ('ampm' in q) {  // the form asks for a twelve-hour time and AM or PM
    if (!q.ampm) throw new Error('Choose AM or PM.');
    timeText += ' ' + q.ampm.toUpperCase();
  }
  const d = parseDate(q.date), t = parseTime(timeText);
  const local = E.naive(d.Y, d.m, d.d, t.H, t.M, t.S);
  const place = (q.place || '').trim();
  const lat = (q.lat || '').trim(), lon = (q.lon || '').trim(), tz = (q.tz || '').trim();
  let la, lo, zone;
  if (lat && lon) {
    la = parseFloat(lat); lo = parseFloat(lon); zone = tz || '5.5';
    if (!Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180) throw new Error('Latitude and longitude need to be numbers, like 26.152 and 85.897.');
  } else {
    const g = place ? await lookup(place) : null;
    if (!g) throw new Error(place ? `${place} is not a city this app knows yet. Give latitude, longitude and the UTC offset at birth.` : 'A city is needed, or latitude, longitude and UTC offset.');
    la = g[0]; lo = g[1]; zone = tz || g[2];
  }
  const hours = tzHours(zone, local);
  if (hours === null || !Number.isFinite(hours)) throw new Error('The UTC offset was not understood. Write it like +5:30.');
  const c = E.compute(name, local, hours, la, lo);
  c.place = place; c.zone = zone; c.category = 'Your charts';
  return c;
}

// ---------- charts kept on this phone ----------

function yours() { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } }
function saveChart(c) {
  const s = slugOf(c.name) + '-' + c.birth.replace(/-/g, '').replace(' ', '-').replace(':', '');
  const rec = { slug: s, name: c.name, birth: c.birth, tz: c.tz, lat: c.lat, lon: c.lon, place: c.place || '', zone: c.zone || '', lagna: c.lagna.signName, moon: c.planets.Chandra.signName, nakshatra: c.planets.Chandra.nakName, saved: new Date().toISOString() };
  memo[s] = rec;
  try { localStorage.setItem(KEY, JSON.stringify([rec, ...yours().filter((r) => r.slug !== s)])); } catch { /* storage off: the chart still opens this visit */ }
  return s;
}
function index() { return [...yours().map((r) => ({ ...r, category: 'Your charts' })), ...RECORDS]; }
function loadChart(slug) {
  const r = memo[slug] || yours().find((x) => x.slug === slug) || RECORDS.find((x) => x.slug === slug);
  if (!r) return null;
  const c = E.compute(r.name, E.parseNaive(r.birth), r.tz, r.lat, r.lon);
  for (const k of ['place', 'zone', 'category', 'rodden', 'source']) if (r[k]) c[k] = r[k];
  return c;
}

// ---------- routing ----------

let abort = null, renderId = 0;
const engine = E.init();
engine.catch(() => {});
engine.then(() => gazetteer()).catch(() => {});  // warm the city table while the name and date are typed

function show(page) {
  if (abort) abort.abort();
  abort = new AbortController();
  document.title = page.title;
  document.body.style.background = page.field; document.body.style.color = page.ink;
  app.innerHTML = (page.css ? `<style>${page.css}</style>` : '') + page.body;
  window.scrollTo(0, 0);
  if (page.mount) page.mount(abort.signal, ctx);
}

function path() {
  let p = decodeURIComponent(location.pathname);
  if (p.startsWith(BASE)) p = p.slice(BASE.length);
  return p.replace(/^\/+|\/+$/g, '');
}

async function render() {
  const my = ++renderId, p = path();
  if (p === '') return show(V.home());
  if (p === 'saved') return show(V.saved(index()));
  const m = /^c\/([a-z0-9-]+)(?:\/(graha|share)\/([A-Z][a-z]+)|\/(dasha))?$/.exec(p);
  if (!m) return show(V.notFound());
  try { await engine; } catch (e) { return show(V.failed(e && e.message)); }
  if (my !== renderId) return;
  const slug = m[1], c = loadChart(slug);
  if (!c) return show(V.notFound());
  if (m[4] === 'dasha') return show(V.dasha(c, slug));
  if (m[2]) {
    const g = m[3];
    if (!E.GRAHAS.includes(g)) return show(V.notFound());
    return show(m[2] === 'graha' ? V.graha(c, slug, g) : V.share(c, slug, g));
  }
  show(V.chart(c, slug, T.forWeek(c, G.week(c))));
}

async function draw(q) {
  try {
    await engine;
    const c = await computeFrom(q);
    const slug = saveChart(c);
    history.pushState(null, '', BASE + 'c/' + slug);
    render();
  } catch (e) {
    const msg = (e && e.message) || String(e);
    if (!E.ready()) return show(V.failed(msg));
    const step = /city|latitude|offset/i.test(msg) ? 2 : 1;
    show(V.home(msg, q, step));
  }
}
const ctx = { draw, suggest };

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href]');
  if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank') return;
  const href = a.getAttribute('href'); if (!href || href.startsWith('#')) return;
  const u = new URL(a.href);
  if (u.origin !== location.origin || !u.pathname.startsWith(BASE)) return;
  e.preventDefault();
  if (u.pathname + u.search !== location.pathname + location.search) history.pushState(null, '', u.pathname + u.search);
  render();
});
window.addEventListener('popstate', render);
render();
