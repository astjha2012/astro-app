// Rules-based copy, a port of tools/engine/readings.py: what each graha, house, varga and dasha says
// in this chart. Deterministic, built from the phrase banks in data.js and the computed facts.
import * as E from './engine.js';
import { KW, SHORT, IN_HOUSE, WITH, YOGA, SEEN, ALONE, D9H, D10H, CONS, DAY, STONE, P7, P7OCC, P7LORD, DKN, D9L, C10, C10OCC, AMKN, C10LORD } from './data.js';
const { SIGNS, ORD, LORD, OWN, EXALT, GRAHAS, SPECIAL_DRISHTI } = E;

const pick = (bank, p) => bank[Math.trunc(p.deg) % bank.length];
const nth = (h) => ORD[h - 1];
const P = (c, g) => c.planets[g];
const lagnaSign = (c) => c.lagna.sign;
const houseOfSign = (c, s) => ((s - lagnaSign(c)) % 12 + 12) % 12 + 1;
const owned = (c, g) => (OWN[g] || []).map((s) => houseOfSign(c, s)).sort((a, b) => a - b);
const dispositor = (c, g) => LORD[P(c, g).sign];
const fill = (s, G, n, kw) => s.replaceAll('{G}', G).replaceAll('{n}', n).replaceAll('{kw}', kw);
export function join(names) {
  names = [...names];
  if (!names.length) return '';
  if (names.length === 1) return names[0];
  return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
}
function d9Dignity(g, s) {
  if (!(g in EXALT)) return '';
  if (s === EXALT[g][0]) return 'uccha';
  if (s === (EXALT[g][0] + 6) % 12) return 'neecha';
  if (OWN[g].includes(s)) return 'own sign';
  return '';
}
const when = (d) => E.fmt(d, '%b %Y');
const year = (d) => E.fmt(d, '%Y');
/** Python's fixed-point formatting: round half to even on an exact half. */
export function fixed(x, digits) {
  const k = 10 ** digits, y = x * k, f = Math.floor(y);
  if (y - f === 0.5) return ((f % 2 === 0 ? f : f + 1) / k).toFixed(digits);
  return (Math.round(y) / k).toFixed(digits);
}
const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

/** Who cancels a debilitation, if anyone: the sign's lord or the graha exalted there, in a kendra. */
export function neechaBhanga(c, g) {
  const p = P(c, g);
  const cands = [LORD[p.sign], ...Object.entries(EXALT).filter(([x, [s]]) => s === p.sign && x !== g).map(([x]) => x)];
  for (const x of cands) if ([1, 4, 7, 10].includes(P(c, x).house)) return x;
  return null;
}

export function verdict(g, c) {
  const p = P(c, g), r = c.dasha.running;
  if (p.dignity.startsWith('Uccha')) return 'Uccha';
  if (p.dignity.startsWith('Neecha')) return 'Neecha';
  if (p.sign === p.d9) return 'Vargottama';
  if (c.karakas.Atmakaraka === g) return 'Atmakaraka';
  if (p.dignity === 'Own sign') return 'Own sign';
  if (p.dignity === 'Moolatrikona') return 'Moolatrikona';
  if (LORD[lagnaSign(c)] === g) return 'Lagna lord';
  if (r && r.maha === g) return 'Dasha lord';
  if (p.withPlanets.includes('Rahu')) return 'With Rahu';
  if (p.withPlanets.includes('Ketu')) return 'With Ketu';
  if (p.retro) return 'Retrograde';
  if (p.combust) return 'Combust';
  if (g in OWN) return `${nth(owned(c, g)[0])} lord`;
  if (p.withPlanets.length) return `With ${p.withPlanets[0]}`;
  return `In the ${nth(p.house)}`;
}

export function position(g, c) {
  const p = P(c, g);
  return `${p.signName} ${p.degText}, ${p.nakName} ${p.pada}. In your ${nth(p.house)}.`;
}

export function seenText(g, c) {
  const p = P(c, g), parts = [];
  for (const x of p.seenBy) {
    const off = ((p.house - P(c, x).house) % 12 + 12) % 12 + 1;
    const full = (SPECIAL_DRISHTI[x] || []).includes(off);
    parts.push(`${x}, ${full ? 'full drishti ' : ''}from the ${nth(P(c, x).house)}`);
  }
  let s = parts.join('. ');
  if (p.withPlanets.length) s += (s ? '. ' : '') + `${join(p.withPlanets)} beside it` + (parts.length ? '' : ', no drishti');
  return s || 'No graha';
}

export function rows(g, c) {
  const p = P(c, g), L = c.lagna;
  let dig = p.dignity;
  if (dig.startsWith('Neecha')) { const x = neechaBhanga(c, g); dig = x ? `Neecha, cancelled by ${x} in the ${nth(P(c, x).house)}` : 'Neecha'; }
  const owns = g in OWN ? owned(c, g).map((h) => `${nth(h)} ${SIGNS[(L.sign + h - 1) % 12]}`).join(', ') : `Nothing. Acts through ${dispositor(c, g)}`;
  const dd = d9Dignity(g, p.d9);
  let d9 = p.d9Name + (dd ? ', ' + dd : '') + (p.sign === p.d9 ? ', vargottama' : '');
  d9 += p.d9House === 1 ? ', the D9 lagna' : `, ${nth(p.d9House)} from D9 lagna`;
  const d10 = p.d10Name + (p.d10House === 1 ? ', the D10 lagna' : `, ${nth(p.d10House)} from D10 lagna`);
  const last = g in DAY ? ['Day, stone', DAY[g]] : ['Stone', STONE[g]];
  return [['Dignity', dig], ['Owns', owns], ['Seen by', seenText(g, c)], ['Navamsa', d9], ['Dasamsa', d10], last];
}

export function dignitySentence(g, c) {
  const p = P(c, g), s = p.signName, lord = LORD[p.sign], d = p.dignity;
  if (g === 'Rahu' || g === 'Ketu') return `It owns nothing and acts through ${lord}, who sits in your ${nth(P(c, lord).house)}.`;
  if (d.startsWith('Uccha')) return `In ${s} it is uccha, as strong as it gets, so the house gets the best of it.`;
  if (d.startsWith('Neecha')) {
    const x = neechaBhanga(c, g);
    if (x) return `In ${s} it is neecha, the one sign where it struggles, but ${x} stands in a kendra, your ${nth(P(c, x).house)}, and that cancels the debilitation: the weakness becomes the method.`;
    return `In ${s} it is neecha, the one sign where it struggles, so it works harder for less and knows it.`;
  }
  if (d === 'Own sign') return `In ${s}, its own sign, it is at home and asks nobody's permission.`;
  if (d === 'Moolatrikona') return `In ${s}, its moolatrikona, it runs at full strength.`;
  if (d.startsWith('Friend')) return `In ${s} it sits in ${lord}'s sign, a friend's house, so it gets help.`;
  if (d.startsWith('Enemy')) return `In ${s} it sits in ${lord}'s sign, an enemy's house by the old tables, so the gains come with argument.`;
  return `In ${s} it sits in ${lord}'s sign, neutral ground.`;
}

export function ownsSentence(g, c) {
  const hs = owned(c, g);
  if (!hs.length) return '';
  if (hs.length === 1) return ` It owns your ${nth(hs[0])}, so ${KW[hs[0]]} answer to it.`;
  return ` It owns your ${nth(hs[0])} and your ${nth(hs[1])}, so ${SHORT[hs[0]]} and ${SHORT[hs[1]]} both answer to it.`;
}

export function paragraphs(g, c) {
  const p = P(c, g), h = p.house;
  const p1 = fill(pick(IN_HOUSE[g], p), g, nth(h), KW[h]) + ' ' + dignitySentence(g, c) + ownsSentence(g, c);
  const s2 = [];
  for (const x of p.withPlanets) { const y = YOGA[`${g}|${x}`] || YOGA[`${x}|${g}`]; s2.push(y ? y : `${x} shares the house and ${WITH[x]}.`); }
  for (const x of p.seenBy) {
    const off = ((h - P(c, x).house) % 12 + 12) % 12 + 1;
    s2.push(`${x} looks at it from the ${nth(P(c, x).house)}${(SPECIAL_DRISHTI[x] || []).includes(off) ? ' with a full drishti' : ''}${SEEN[x]}.`);
  }
  if (p.combust) s2.push(`${fixed(p.sunDistance, 0)}° from the Sun, it is combust: the house keeps the function and loses the show.`);
  else if ('sunDistance' in p && p.sunDistance < 30) s2.push(`${fixed(p.sunDistance, 0)}° from the Sun, it stays clear of combustion.`);
  if (p.retro) s2.push('It is retrograde, so the work of this house is revisited: you do it twice, and the second time counts.');
  const k = c.karakas;
  if (k.Atmakaraka === g) s2.push('It is your Atmakaraka, the highest degree in the chart: the life is organised around it.');
  else if (k.Amatyakaraka === g) s2.push('It is your Amatyakaraka, the career graha by the Jaimini count.');
  else if (k.Darakaraka === g) s2.push('It is your Darakaraka: the partner comes through it.');
  const r = c.dasha.running;
  if (r && r.maha === g) s2.push(`Its mahadasha runs now, until ${year(r.mahaEnd)}, so this house is the subject of the years.`);
  else if (r && r.antar === g) s2.push(`Its antardasha runs now, until ${when(r.antarEnd)}, so this house is the subject of the year.`);
  if (!s2.length) s2.push(`No graha shares the house and none looks at it, so it works alone, which for ${g} means ${ALONE[g]}.`);
  const p2 = s2.slice(0, 4).join(' ');
  const d9 = d9Dignity(g, p.d9), vt = p.sign === p.d9;
  let s3 = `In the Navamsa it ${vt ? 'stays in' : 'lands in'} ${p.d9Name}${d9 ? ', ' + d9 : ''}, ${p.d9House === 1 ? 'the D9 lagna itself' : nth(p.d9House) + ' from the D9 lagna'}: ${D9H[p.d9House]}.`;
  if (vt) s3 += ' Vargottama, the same sign in Rasi and Navamsa: what it does at home it does everywhere.';
  s3 += ` The Dasamsa puts it in ${p.d10Name} in the ${nth(p.d10House)}: ${D10H[p.d10House]}.`;
  return [p1, p2, s3];
}

export function shareLine(g, c) {
  const p = P(c, g), v = verdict(g, c), h = p.house, s = p.signName;
  const first = {
    'Uccha': `${g} is uccha in ${s}, as strong as it gets.`, 'Neecha': `${g} is neecha in ${s}, and works harder for it.`,
    'Vargottama': `The same sign in Rasi and Navamsa, so ${g} does not change its mind.`, 'Atmakaraka': `The highest degree in the chart: the life is built around ${g}.`,
    'Own sign': `${g} in its own sign, ${s}, needs no permission.`, 'Moolatrikona': `${g} in ${s}, its moolatrikona, at full strength.`,
    'Lagna lord': `The ruler of your lagna sits in the ${nth(h)}.`, 'Dasha lord': `${g}'s mahadasha runs now, so the ${nth(h)} is the subject.`,
    'With Rahu': `${g} shares the ${nth(h)} with Rahu, so it is amplified.`, 'With Ketu': `${g} shares the ${nth(h)} with Ketu, so it is quieter than it looks.`,
    'Retrograde': `${g} is retrograde: the ${nth(h)} gets done twice.`, 'Combust': `${g} sits close to the Sun: the ${nth(h)} works, unseen.`,
  }[v] ?? `${g} in the ${nth(h)}, in ${s}.`;
  let line = first + ' ' + CONS[h];
  if (line.length > 115) line = first;
  return line;
}

export function houseLordLine(h, c) {
  const lord = LORD[(lagnaSign(c) + h - 1) % 12], lh = P(c, lord).house;
  return lh === h ? `${lord}, here` : `${lord}, in the ${nth(lh)}`;
}

export function houseReading(h, c) {
  const occ = GRAHAS.filter((g) => P(c, g).house === h);
  const lord = LORD[(lagnaSign(c) + h - 1) % 12], lh = P(c, lord).house;
  const lordS = lh === h ? `Its lord ${lord} sits here too, so the house runs itself.` : `Its lord ${lord} sits in your ${nth(lh)}, so ${SHORT[h]} routes through ${SHORT[lh]}.`;
  if (!occ.length) return `Empty. Read the lord: ${lord} in your ${nth(lh)}. ${capitalize(KW[h])} answer to ${SHORT[lh]}, and the house is quiet until a transit wakes it.`;
  const g = occ[0], p = P(c, g), d = p.dignity;
  const note = d.startsWith('Uccha') ? ', uccha' : d.startsWith('Neecha') ? ', neecha' : d === 'Own sign' ? ', own sign' : '';
  let first = `${g} ${p.degText} ${p.signName}${note} in your ${nth(h)}, the house of ${KW[h]}.`;
  if (occ.length > 1) first += ` ${join(occ.slice(1))} with it.`;
  const mid = fill(pick(IN_HOUSE[g], p), g, nth(h), SHORT[h]);
  return `${first} ${mid} ${lordS}`;
}

export function navamsa(c) {
  const L = c.lagna, s7 = (L.d9 + 6) % 12;
  const occ = GRAHAS.filter((g) => P(c, g).d9House === 7);
  const lord = LORD[s7], lp = P(c, lord), ld = d9Dignity(lord, lp.d9);
  const dk = c.karakas.Darakaraka, ak = c.karakas.Atmakaraka;
  const dkp = P(c, dk), akp = P(c, ak);
  const beside = dkp.d9House === lp.d9House;
  const line = `7th of D9 is ${SIGNS[s7]}${occ.length ? ', with ' + join(occ) : ''}. Lord ${lord} in the ${nth(lp.d9House)}${ld ? ', ' + ld : ''}. ` +
    `Darakaraka ${dk} ${beside ? 'beside it' : 'in the ' + nth(dkp.d9House)}.`;
  const dkd = d9Dignity(dk, dkp.d9), akd = d9Dignity(ak, akp.d9);
  const rows_ = [['7th of D9', `${SIGNS[s7]}${occ.length ? ', with ' + join(occ) : ', empty'}. Lord ${lord} in the ${nth(lp.d9House)}`],
    ['Darakaraka', `${dk} ${dkp.degText}, D9 ${nth(dkp.d9House)} ${dkp.d9Name}${dkd ? ', ' + dkd : ''}`],
    ['Atmakaraka', `${ak} ${akp.degText}, D9 ${nth(akp.d9House)} ${akp.d9Name}${akd ? ', ' + akd : ''}`]];
  const p1 = `The Navamsa 7th is ${SIGNS[s7]}: ${P7[s7]}.` + (occ.length ? ' ' + occ.map((g) => P7OCC[g]).join('. ') + '.' : ' No graha sits in it, so the sign and its lord say it all.');
  const r7 = (L.sign + 6) % 12, r7lord = LORD[r7];
  const p2 = `Its lord ${lord} sits in the D9 ${nth(lp.d9House)}, ${lp.d9Name}${ld ? ', ' + ld : ''}: ${P7LORD[lp.d9House]}. ` +
    `Read with the Rasi: your 7th there is ${SIGNS[r7]}, lord ${r7lord} in the ${nth(P(c, r7lord).house)}.`;
  const d9l = GRAHAS.filter((g) => P(c, g).d9House === 1);
  const p3 = `Darakaraka ${dk}, the graha with the lowest degree in your chart, sits in the D9 ${nth(dkp.d9House)}${dkd === 'own sign' ? ' in its own sign' : ''}: ${DKN[dk]}. ` +
    (d9l.length ? `${join(d9l)} in the D9 lagna, ${L.d9Name}: ` : `The D9 lagna is ${L.d9Name}: `) + `whatever the Rasi says, ${D9L[L.d9]}.`;
  return { line, rows: rows_, paras: [p1, p2, p3], open: dk };
}

export function dasamsa(c) {
  const L = c.lagna, s10 = (L.d10 + 9) % 12;
  const occ = GRAHAS.filter((g) => P(c, g).d10House === 10);
  const lord = LORD[s10], lp = P(c, lord);
  const amk = c.karakas.Amatyakaraka, ap = P(c, amk);
  const line = `10th of D10 is ${SIGNS[s10]}${occ.length ? ', holding ' + join(occ) : ''}. Lord ${lord} in the ${nth(lp.d10House)}, ${lp.d10Name}.`;
  const rows_ = [['10th of D10', `${SIGNS[s10]}${occ.length ? ', with ' + join(occ) : ', empty'}`], ['10th lord', `${lord}, in the ${nth(lp.d10House)}, ${lp.d10Name}`],
    ['Amatyakaraka', `${amk} ${ap.degText}, ${ap.d10House === 10 ? 'in that 10th' : 'D10 ' + nth(ap.d10House) + ' ' + ap.d10Name}`]];
  const p1 = `The Dasamsa 10th is ${SIGNS[s10]}: ${C10[s10]}.` + (occ.length ? ' ' + occ.map((g) => C10OCC[g]).join('; ') + '.' : ' Nothing sits in it, so the lord carries the work.');
  const p2 = `Amatyakaraka ${amk}, the second-highest degree in your chart at ${ap.degText}, ` +
    (ap.d10House === 10 ? `is the same ${amk} that sits in that 10th. Your career graha and your 10th occupant are one planet, which is rare and simplifying: there is one job, and it is a long one.`
      : `sits in the D10 ${nth(ap.d10House)}, ${ap.d10Name}: ${AMKN[amk]}.`);
  const r10 = (L.sign + 9) % 12, r10lord = LORD[r10];
  const p3 = `10th lord ${lord} sits in the D10 ${nth(lp.d10House)}, ${lp.d10Name}: ${C10LORD[lp.d10House]}. ` +
    `In the Rasi the 10th is ${SIGNS[r10]}, its lord ${r10lord} in your ${nth(P(c, r10lord).house)}.`;
  return { line, rows: rows_, paras: [p1, p2, p3], open: amk };
}

export function dashaParagraph(c) {
  const r = c.dasha.running;
  if (!r) { const d = c.dasha; return `${d.balanceLord} ran ${fixed(d.balanceYears, 1)} years from birth; no period is on the clock today.`; }
  const M = r.maha, A = r.antar, hm = P(c, M).house, ha = P(c, A).house;
  const rel = hm === ha ? 'pull together, since they share the house' : ((hm - ha) % 12 + 12) % 12 === 6 ? 'pull in opposite directions' : 'take turns';
  const wa = P(c, A).withPlanets;
  let s = `${M} with ${A} antar is the period where your ${nth(hm)} and your ${nth(ha)} run the year: ${SHORT[hm]} and ${SHORT[ha]} ${rel}.`;
  if (M === A) s = `${M} with its own antar is the period where your ${nth(hm)} runs the year without a second voice: ${KW[hm]}, undiluted.`;
  s += ` ${A} sits ${wa.length ? 'with ' + join(wa) : 'alone'} in your ${nth(ha)}, so the year ${WITH[A]} and it ${wa.length ? 'brings company' : 'does so on its own terms'}.`;
  return s;
}

export function moonNowLine(h, withPlanets) {
  return `Moon in your ${nth(h)}` + (withPlanets.length ? `, with ${join(withPlanets)}` : '');
}
