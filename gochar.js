// Transits (gochar) over a natal chart, a port of tools/engine/gochar.py: sidereal positions day by
// day, the Moon's sign changes to the minute, the next Surya ingress, all as houses from the natal lagna.
import * as E from './engine.js';
const { GRAHAS, SIGNS, ORD, DAY_MS } = E;

/** Sign changes of a body between local t0 and t0 + hours, refined to the minute. */
export function ingresses(lonFn, t0, tz, hours, stepMinutes) {
  const jd0 = E.jdUT(t0, tz); const out = [];
  let prev = Math.floor(lonFn(jd0) / 30); const n = Math.floor(hours * 60 / stepMinutes);
  for (let i = 1; i <= n; i++) {
    const jd = jd0 + i * stepMinutes / 1440;
    const s = Math.floor(lonFn(jd) / 30);
    if (s !== prev) {
      let lo = jd - stepMinutes / 1440, hi = jd;
      for (let k = 0; k < 12; k++) {
        const mid = (lo + hi) / 2;
        if (Math.floor(lonFn(mid) / 30) === prev) lo = mid; else hi = mid;
      }
      out.push([new Date(t0.getTime() + (hi - jd0) * DAY_MS), s]); prev = s;
    }
  }
  return out;
}

export function company(natalByHouse, h) {
  const names = natalByHouse[h] || [];
  if (!names.length) return '';
  if (names.length === 1) return `, where ${names[0]} sits`;
  return `, where ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]} sit`;
}

/** Seven days of transits over chart c: per day every graha's sign and natal house, the Moon's house, and up to three lines of what moves. */
export function week(c, start = null, days = 7, tz = null) {
  tz = tz === null ? c.tz : tz;
  const lagna = c.lagna.sign;
  const natalByHouse = {};
  for (const g of GRAHAS) (natalByHouse[c.planets[g].house] = natalByHouse[c.planets[g].house] || []).push(g);
  start = start || E.today();
  const t0 = start;
  const moonIng = ingresses(E.moonLon, t0, tz, (days + 3) * 24, 20);
  const sunIng = ingresses(E.sunLon, t0, tz, 45 * 24, 360);
  const out = [];
  for (let d = 0; d < days; d++) {
    const day = E.addDays(start, d);
    const noon = new Date(day.getTime() + 12 * 3600000);
    const pos = E.positions(E.jdUT(noon, tz));
    const planets = {};
    for (const g of GRAHAS) {
      const { lon, speed } = pos[g]; const s = Math.floor(lon / 30);
      planets[g] = { sign: s, signName: SIGNS[s], deg: Math.round((lon - s * 30) * 100) / 100, lon: E.round4(lon), speed: E.round4(speed), house: ((s - lagna) % 12 + 12) % 12 + 1, retro: speed < 0 && !['Surya', 'Chandra', 'Rahu', 'Ketu'].includes(g) };
    }
    const mh = planets.Chandra.house, ms = planets.Chandra.signName;
    const dayKey = E.fmt(day, '%Y-%m-%d');
    const todayIng = moonIng.filter(([t]) => E.fmt(t, '%Y-%m-%d') === dayKey);
    const later = moonIng.filter(([t]) => E.fmt(t, '%Y-%m-%d') > dayKey);
    const moves = [];
    if (todayIng.length) {
      for (const [t, s] of todayIng) { const h = ((s - lagna) % 12 + 12) % 12 + 1; moves.push([E.fmt(t, '%H:%M'), `Moon enters ${SIGNS[s]}, your ${ORD[h - 1]}${company(natalByHouse, h)}`]); }
    } else moves.push(['All day', `Moon in ${ms}, your ${ORD[mh - 1]}${company(natalByHouse, mh)}`]);
    if (later.length) { const [t, s] = later[0]; const h = ((s - lagna) % 12 + 12) % 12 + 1; moves.push([E.fmt(t, '%-d %b'), `Moon enters ${SIGNS[s]}, your ${ORD[h - 1]}, ${E.fmt(t, '%H:%M')}`]); }
    const nxt = sunIng.filter(([t]) => E.fmt(t, '%Y-%m-%d') >= dayKey);
    if (nxt.length) { const [t, s] = nxt[0]; const h = ((s - lagna) % 12 + 12) % 12 + 1; moves.push([E.fmt(t, '%-d %b'), `Surya enters ${SIGNS[s]}, your ${ORD[h - 1]}${company(natalByHouse, h)}`]); }
    out.push({ date: dayKey, label: String(day.getUTCDate()), full: E.fmt(day, '%-d %b'), planets, moonHouse: mh, moonSign: ms, moves: moves.slice(0, 3) });
  }
  return { days: out };
}
