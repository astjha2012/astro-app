// Transit (gochar) analysis for each house, a line-for-line port of tools/engine/transits.py, which
// documents the rules (research/transits/transit-rules.md). Deterministic text from the computed facts.
import * as E from './engine.js';
import { join } from './readings.js';
const { SIGNS, ORD, LORD, GRAHAS } = E;
const ASPECTS = { Surya: [7], Chandra: [7], Budha: [7], Shukra: [7], Guru: [5, 7, 9], Shani: [3, 7, 10], Mangal: [4, 7, 8], Rahu: [5, 7, 9], Ketu: [7] };
const MALEFICS = ['Shani', 'Rahu', 'Mangal'];
const CLOSE = 10 / 3, CORE = 0.8, JUNCTIONS = [0, 120, 240], EPS = 1e-9;
export const HOUSE_EN = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth', 'Eleventh', 'Twelfth'];
const HOUSE_CTX = {
  1: ['identity, vitality, initiative and personal direction', 'you, and how you take part in relationships', 'a clearer direction or constructive engagement', 'competing personal demands or difficulty acting consistently'],
  2: ['resources, family, speech, food and shared material priorities', 'close family and those you share resources with', 'family dialogue or resource-building', 'expectations, spending or communication'],
  3: ['effort, skills, communication and practical initiatives', 'siblings and everyday contacts', 'learning, cooperation or a project', 'competing initiatives or strained communication'],
  4: ['home, property, roots, domestic stability and emotional security', 'mother and the people who share the home', 'settling domestic matters or a more secure base', 'home responsibilities, differing needs or difficulty feeling settled'],
  5: ['creativity, learning, discernment and children', 'children and the people you guide', 'study, creative work or constructive involvement with children', 'demanding learning or parenting responsibilities'],
  6: ['everyday work, service, routines, debts and disputes', 'colleagues in daily tasks and people in a disagreement', 'organising duties or addressing obligations', 'workload or repeated disputes'],
  7: ['marriage, romantic and business partnerships, agreements and collaboration', 'partners', 'dialogue or useful cooperation', 'incompatible expectations or difficult negotiations'],
  8: ['in-laws, transformation, research and shared resources or responsibilities', 'in-laws and those who share responsibilities with you', 'understanding, assistance or constructive handling of shared obligations', 'strain involving in-laws or shared obligations'],
  9: ['father, teachers, higher learning, purpose and long journeys', 'father, teachers and those who guide you', 'useful advice, education or a clearer sense of direction', 'disagreements with authority figures or disrupted plans'],
  10: ['career, contribution, responsibility and public standing', 'supervisors, senior colleagues and those who share professional responsibility', 'constructive responsibility or recognition', 'accountability or workplace demands'],
  11: ['gains, aspirations, networks and community', 'elder siblings, friends and wider professional contacts', 'useful connections and progress toward goals', 'uneven gains or conflicting expectations'],
  12: ['rest, withdrawal, expenditure, distant places and release', 'those at a distance, and your own time apart', 'completing matters or finding space to recover', 'costs or difficulty withdrawing from obligations'],
};

const dist = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
const signOf = (lon) => ((Math.floor(lon / 30) % 12) + 12) % 12;
const count = (f, t) => ((t - f) % 12 + 12) % 12 + 1;
const hOf = (c, s) => ((s - c.lagna.sign) % 12 + 12) % 12 + 1;
const nth = (h) => ORD[h - 1];
const cap = (s) => s.slice(0, 1).toUpperCase() + s.slice(1);

/** How transiting T reaches a target: a house (key = its sign) or a natal planet (key = its name). */
export function contact(c, pos, T, kind, key) {
  const t = pos[T].lon, ts = signOf(t);
  let typ, n;
  if (kind === 'house') {
    n = count(ts, key);
    if (ts === key) typ = 'occupy'; else if (ASPECTS[T].includes(n)) typ = 'aspect'; else return null;
  } else {
    const nl = c.planets[key].lon, ns = signOf(nl); n = count(ts, ns);
    if (dist(t, nl) <= CLOSE + EPS) typ = 'close'; else if (ts === ns) typ = 'broad'; else if (ASPECTS[T].includes(n)) typ = 'aspect'; else return null;
  }
  return { type: typ, n, k: hOf(c, ts) };
}

function phrase(T, ct) {
  if (ct.type === 'occupy') return `${T} in it`;
  if (ct.type === 'close') return `${T} close on it`;
  if (ct.type === 'broad') return `${T} in its sign`;
  return `${T}'s ${nth(ct.n)} aspect from your ${nth(ct.k)}`;
}

export function moonWaxing(pos) { const e = ((pos.Chandra.lon - pos.Surya.lon) % 360 + 360) % 360; return e > 0 && e <= 180; }
export function moonKetu(c, pos) {
  const k = c.planets.Ketu;
  if (dist(pos.Chandra.lon, k.lon) <= CLOSE + EPS) return 'close';
  if (signOf(pos.Chandra.lon) === k.sign) return 'broad';
  return null;
}
export function gandanta(lon) { const d = Math.min(...JUNCTIONS.map((j) => dist(lon, j))); return d <= CORE + EPS ? 'core' : d <= CLOSE + EPS ? 'broad' : null; }
export function nodalApproach(c, lon, speed) {
  if (speed === 0) return null;
  const s = signOf(lon);
  const boundary = speed < 0 ? s * 30 : ((s + 1) * 30) % 360;
  if (!JUNCTIONS.includes(boundary) || dist(lon, boundary) > CLOSE + EPS) return null;
  const dest = speed < 0 ? (s + 11) % 12 : (s + 1) % 12;
  return { dest, house: hOf(c, dest), core: dist(lon, boundary) <= CORE + EPS };
}

export function evaluate(c, pos, kind, key, ctx) {
  const cts = {};
  for (const T of GRAHAS) { const ct = contact(c, pos, T, kind, key); if (ct) cts[T] = ct; }
  const supp = []; let direct = null;
  if (cts.Guru) { if (cts.Guru.type === 'aspect') supp.push('Guru'); else direct = cts.Guru.type; }
  const pair = !!(cts.Guru && cts.Budha);
  if (pair) { if (!supp.includes('Guru')) supp.push('Guru'); supp.push('Budha'); }
  if (cts.Shukra) supp.push('Shukra');
  if (cts.Chandra && ctx.waxing && !ctx.moonKetu) supp.push('Chandra');
  const mal = MALEFICS.filter((m) => cts[m]);
  const pressure = mal.length >= 2;
  const mk = kind === 'house' && key === ctx.ketuSign ? ctx.moonKetu : null;
  const hasPress = pressure || !!direct || !!mk;
  let cond;
  if (supp.length && hasPress) cond = supp.length === 1 && pressure ? 'caution' : 'mixed';
  else if (hasPress) cond = 'pressured';
  else if (supp.length) cond = 'supported';
  else cond = 'quiet';
  return { contacts: cts, supp, pair, mal, direct, active: !!cts.Rahu, pressure, moonKetu: mk, detach: kind === 'house' && !!cts.Ketu && cts.Ketu.type === 'occupy', cond };
}

function clauses(ev, kind, own = null, ownLord = null, occupant = false) {
  const S = ev.supp.map((T) => phrase(T, ev.contacts[T]));
  const out = [];
  if (S.length) out.push(`${join(S)} support${S.length === 1 ? 's' : ''} it` + (ev.pair ? ', Guru and Budha as a pair' : ''));
  const M = ev.mal.map((T) => phrase(T, ev.contacts[T]));
  if (M.length >= 2) out.push(`${join(M)} press on it together` + (ev.active ? ', and Rahu makes it active' : ''));
  else if (M.length === 1 && !occupant) out.push(`${M[0]} reaches it alone, which the rules do not count as pressure` + (ev.active ? ', though Rahu makes it active' : ''));
  else if (ev.active) out.push(`${phrase('Rahu', ev.contacts.Rahu)} makes it active`);
  if (ev.direct) out.push(kind === 'house' ? 'Guru passes through it, which brings demands' : `Guru ${ev.direct === 'close' ? 'close on it' : 'in its sign'} brings demands`);
  if (ev.moonKetu) out.push(`the Moon sits over your natal Ketu here, ${ev.moonKetu === 'close' ? 'close' : 'at a distance'}, which the rules read as unease or sensitivity for a day or two`);
  if (ev.detach) out.push('Ketu in it brings detachment or a wish for space');
  if (own && S.length) out.push(`its own lord ${ownLord} ${own.type === 'occupy' ? 'sits in it' : 'looks at it from your ' + nth(own.k)}, which reinforces delivery`);
  return out;
}

const sentence = (cl) => cap(cl.join('; ')) + '.';

function combine(hc, lc) {
  const side = (x) => (x === 'mixed' ? 'M' : x === 'pressured' || x === 'caution' ? 'P' : x === 'supported' ? 'S' : 'Q');
  const H = side(hc), L = side(lc);
  if (H === 'M' || L === 'M' || (H === 'S' && L === 'P') || (H === 'P' && L === 'S')) return 'Mixed';
  if (H === 'P' || L === 'P') return 'Caution';
  if (H === 'S' || L === 'S') return 'Supportive';
  return 'Quiet';
}

function short(hv, lv, L) {
  const a = [];
  if (hv.supp.length) a.push(`${join(hv.supp)} support${hv.supp.length === 1 ? 's' : ''} the house`);
  if (hv.pressure) a.push(`${join(hv.mal)} press on it`); else if (hv.direct) a.push('Guru passes through it');
  if (hv.moonKetu) a.push('the Moon is over natal Ketu here');
  if (!a.length) a.push('nothing reaches the house itself');
  const b = [];
  if (lv.supp.length) b.push(`supported by ${join(lv.supp)}`);
  if (lv.pressure) b.push(`pressed by ${join(lv.mal)}`); else if (lv.direct) b.push("under Guru's passage");
  const lordS = b.length ? `lord ${L} is ${b.join(' and ')}` : `lord ${L} has no contact`;
  return cap(a.join('; ')) + `. Its ${lordS}.`;
}

const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Twelve house readings for transit positions pos = {graha: {lon, speed}}; timing = {house: [lines]} from relief(). */
export function analyse(c, pos, timing = null) {
  const ctx = { waxing: moonWaxing(pos), moonKetu: moonKetu(c, pos), ketuSign: c.planets.Ketu.sign };
  const lagna = c.lagna.sign, ll = LORD[lagna], ak = c.karakas.Atmakaraka;
  const approach = { Rahu: nodalApproach(c, pos.Rahu.lon, pos.Rahu.speed), Ketu: nodalApproach(c, pos.Ketu.lon, pos.Ketu.speed) };
  const cancer8 = lagna === 8 && signOf(pos.Guru.lon) === 3;
  const gand = cancer8 ? gandanta(pos.Guru.lon) : null;
  const out = [];
  for (let h = 1; h <= 12; h++) {
    const s = (lagna + h - 1) % 12, L = LORD[s];
    const occ = GRAHAS.filter((g) => c.planets[g].house === h);
    const hv = evaluate(c, pos, 'house', s, ctx);
    const lv = evaluate(c, pos, 'planet', L, ctx);
    let own = contact(c, pos, L, 'house', s);
    if (own && ((L === 'Guru' && own.type === 'occupy') || (L === 'Chandra' && ctx.moonKetu))) own = null;
    const cl = clauses(hv, 'house', own, L);
    if (h === 8 && cancer8) cl.push('Guru in Karka, your 8th, is the saving grace the rules name for this house, with its demands' + (gand ? ', and it stands in gandanta, where transitions are rough' : ''));
    for (const g of ['Ketu', 'Rahu']) {
      const ap = approach[g];
      if (ap && ap.house === h) cl.push((g === 'Ketu' ? `Ketu is about to enter ${SIGNS[ap.dest]}, your ${nth(h)}, so detachment or a wish for space about ${HOUSE_CTX[h][1]} can begin before it arrives`
        : `Rahu is about to enter ${SIGNS[ap.dest]}, your ${nth(h)}, and involvement there can grow before it arrives`) + (ap.core ? ', at the core of the junction' : ''));
    }
    const p1 = cl.length ? sentence(cl) : 'Nothing reaches the house itself today.';
    const roles = (L === ll ? ', also your lagna lord' : '') + (L === ak && L === ll ? ' and Atmakaraka' : L === ak ? ', your Atmakaraka' : '');
    const lcl = clauses(lv, 'planet');
    const where = occ.includes(L) ? 'sits in it' : `natal in your ${nth(c.planets[L].house)}`;
    const p2 = `Its lord ${L}, ${where}${roles}` + (lcl.length ? `: ${lcl.join('; ')}.` : ', has no qualifying contact today.');
    const base = clauses({ ...hv, moonKetu: null, detach: false }, 'house', null, null, true);
    const sameOcc = [], solo = []; let oactive = false;
    for (const g of occ) {
      if (g === L) continue;
      const ov = evaluate(c, pos, 'planet', g, ctx), ocl = clauses(ov, 'planet', null, null, true);
      oactive = oactive || ov.active;
      (ocl.length && same(ocl, base) ? sameOcc : solo).push([g, ocl]);
    }
    const p3 = [];
    if (sameOcc.length) p3.push(`Natal ${join(sameOcc.map(([g]) => g))} here take${sameOcc.length === 1 ? 's' : ''} the same contacts as the house.`);
    for (const [g, ocl] of solo) p3.push(`Natal ${g} here` + (ocl.length ? `: ${ocl.join('; ')}.` : ' has no qualifying contact today.'));
    const status = combine(hv.cond, lv.cond);
    const active = hv.active || lv.active || oactive || !!(approach.Rahu && approach.Rahu.house === h);
    const [topics, people, good, bad] = HOUSE_CTX[h];
    const head = status + (active ? ' and active' : '');
    let p4;
    if (status === 'Supportive') p4 = `${head}: ${good} in ${topics}. The people in it: ${people}.`;
    else if (status === 'Caution') p4 = `${head}: ${bad} in ${topics}. The people in it: ${people}.` + (hv.cond === 'caution' || lv.cond === 'caution' ? ' Pressure is more prominent, with some support.' : '');
    else if (status === 'Mixed') {
      const split = hv.cond === 'supported' && (lv.cond === 'pressured' || lv.cond === 'caution') ? ' The opening is in the circumstances; carrying it through is the harder part.'
        : (hv.cond === 'pressured' || hv.cond === 'caution') && lv.cond === 'supported' ? ' The circumstances are the hard part; the resources to carry things through are there.' : '';
      p4 = `${head}: ${good} alongside ${bad}, in ${topics}. The people in it: ${people}.` + split;
    } else p4 = `${head}: no qualifying transit today for ${topics}.`;
    const paras = [p1, p2, ...p3, p4];
    if (timing && timing[h]) paras.push(timing[h].join(' '));
    out.push({ house: h, status, active, summary: `${head}. ${short(hv, lv, L)}`, paras });
  }
  return out;
}

const fmtD = (d) => E.fmt(d, '%-d %b %Y');
const r4 = (x) => E.round4(x);

/** {house: [timing lines]} for every house or lord under pressure or Guru's passage on `start` (a naive date). */
export function relief(c, start, days = 730, tz = null) {
  tz = tz === null ? c.tz : tz;
  const lagna = c.lagna.sign;
  const daily = [];
  for (let i = 0; i <= days; i++) {
    const noon = new Date(E.addDays(start, i).getTime() + 12 * 3600000), jd = E.jdUT(noon, tz);
    if (i === 0) { const p = E.positions(jd), o = {}; for (const g of GRAHAS) o[g] = { lon: r4(p[g].lon), speed: r4(p[g].speed) }; daily.push(o); }
    else { const o = {}; for (const g of ['Shani', 'Rahu', 'Mangal', 'Guru']) { const p = E.calc(jd, g); o[g] = { lon: r4(p.lon), speed: r4(p.speed) }; } daily.push(o); }
  }
  const pos0 = daily[0];
  const ctx = { waxing: moonWaxing(pos0), moonKetu: moonKetu(c, pos0), ketuSign: c.planets.Ketu.sign };
  const out = {};
  for (let h = 1; h <= 12; h++) {
    const s = (lagna + h - 1) % 12, L = LORD[s];
    const lines = [];
    for (const [kind, key, name] of [['house', s, 'the house'], ['planet', L, `its lord ${L}`]]) {
      const ev = evaluate(c, pos0, kind, key, ctx);
      if (!ev.pressure && !ev.direct) continue;
      const mals = (p) => MALEFICS.filter((m) => contact(c, p, m, kind, key));
      const jup = (p) => { const ct = contact(c, p, 'Guru', kind, key); return ct ? ct.type : null; };
      if (ev.pressure) {
        const n0 = ev.mal.length; let end = null, ret = null, part = null;
        for (let i = 1; i <= days; i++) {
          const n = mals(daily[i]).length;
          if (end === null) { if (n0 === 3 && part === null && n === 2) part = i; if (n < 2) end = i; }
          else if (n >= 2) { ret = i; break; }
        }
        if (part) lines.push(`One of the three on ${name} eases around ${fmtD(E.addDays(start, part))}; two remain.`);
        if (end) lines.push(`The pressure on ${name} eases around ${fmtD(E.addDays(start, end))}` + (ret ? ` and returns ${fmtD(E.addDays(start, ret))}` : '') + '.');
        else lines.push(`No ending to the pressure on ${name} was found within two years.`);
        const now = jup(pos0) === 'aspect'; let arrive = null, leave = null;
        for (let i = 1; i <= days; i++) {
          const a = jup(daily[i]) === 'aspect';
          if (!now && arrive === null && a) arrive = i;
          if ((now || arrive !== null) && leave === null && !a && (arrive === null || i > arrive)) { leave = i; break; }
        }
        if (now) lines.push("Guru's aspect already supports " + name + (leave ? ` until ${fmtD(E.addDays(start, leave))}` : ' beyond two years') + '.');
        else if (arrive) lines.push(`Guru's aspect supports ${name} from ${fmtD(E.addDays(start, arrive))}` + (leave ? ` until ${fmtD(E.addDays(start, leave))}` : '') + '.');
      }
      if (ev.direct) {
        let end = null;
        for (let i = 1; i <= days; i++) if (!['close', 'broad', 'occupy'].includes(jup(daily[i]))) { end = i; break; }
        lines.push(end ? `Guru's passage over ${name} ends around ${fmtD(E.addDays(start, end))}.` : `Guru's passage over ${name} continues beyond two years.`);
      }
    }
    if (ctx.moonKetu && h === c.planets.Ketu.house) {
      const t0 = new Date(start.getTime() + 12 * 3600000);
      for (let k = 1; k <= 4 * 72; k++) {
        const t = new Date(t0.getTime() + 20 * k * 60000);
        if (!moonKetu(c, { Chandra: { lon: E.moonLon(E.jdUT(t, tz)) } })) { lines.push(`The Moon leaves natal Ketu around ${E.fmt(t, '%H:%M')} on ${E.fmt(t, '%-d %b')}.`); break; }
      }
    }
    if (lines.length) out[h] = lines;
  }
  return out;
}

/** Attach a twelve-house analysis to each day of a gochar week, with relief timing from the first day. */
export function forWeek(c, wk, start = null) {
  start = start || E.parseNaive(wk.days[0].date);
  const timing = relief(c, start);
  for (const d of wk.days) {
    const pos = {}; for (const g of GRAHAS) pos[g] = { lon: d.planets[g].lon, speed: d.planets[g].speed };
    d.houses = analyse(c, pos, timing);
  }
  return wk;
}
