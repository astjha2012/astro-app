// The app's screens, a port of app/screens.py. Each function returns {title, body, field, ink, css, mount}
// and the router puts it on the page. Solid State: Anek type, one flat field per screen, the chart full bleed.
import * as E from './engine.js';
import * as R from './readings.js';
import { CELL, HOUSE_DEV, HOUSE_EN, YEAR_WORDS } from './data.js';
import { layout, initChart } from './chart.js';
const { GRAHAS, ORD, LORD, DEV, DEV_FULL, DASHA_YEARS } = E;

export const OFF = '#F1F0EA', INK = '#141518', WASABI = '#E6EA4F', ULTRA = '#0A14E8', PERS = '#FF5C34';
const POLY = { 1: 'M150 0 L225 75 L150 150 L75 75 Z', 2: 'M0 0 L150 0 L75 75 Z', 3: 'M0 0 L75 75 L0 150 Z', 4: 'M0 150 L75 75 L150 150 L75 225 Z', 5: 'M0 150 L75 225 L0 300 Z', 6: 'M0 300 L75 225 L150 300 Z', 7: 'M150 150 L225 225 L150 300 L75 225 Z', 8: 'M150 300 L225 225 L300 300 Z', 9: 'M300 300 L225 225 L300 150 Z', 10: 'M150 150 L225 75 L300 150 L225 225 Z', 11: 'M300 150 L225 75 L300 0 Z', 12: 'M300 0 L225 75 L150 0 Z' };
// numeral baselines for the static SVG chart (tools/charts.py NUM)
const NUM = { 1: [150, 128], 2: [75, 62], 3: [58, 79], 4: [124, 154], 5: [58, 229], 6: [75, 246], 7: [150, 180], 8: [225, 246], 9: [242, 229], 10: [176, 154], 11: [242, 79], 12: [225, 62] };

export function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;'); }
const page = (title, body, field = OFF, ink = INK, css = '', mount = null) => ({ title, body, field, ink, css, mount });

export function byHouse(c, key = 'house') {
  const out = {}; for (let h = 1; h <= 12; h++) out[h] = [];
  for (const g of GRAHAS) out[c.planets[g][key]].push(g);
  return out;
}

/** North Indian chart as inline SVG. occupants: {house: [graha names]}; lit: house to fill. */
export function chartSvg(lagnaSign, occupants, ink, o = {}) {
  const { lit = null, litFill = null, litGlyph = null, retro = [], aria = '', size = 390, chip = 16, litSize = null, litGraha = null, numerals = true } = o;
  const out = [`<svg viewBox="0 0 300 300" width="${size}" height="${size}" role="img" aria-label="${esc(aria)}" style="display:block">`];
  if (lit) out.push(`<path class="cell" d="${POLY[lit]}" fill="${litFill}"/>`);
  out.push(`<g class="draw" fill="none" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"><path d="M0 0 L300 300" pathLength="1000"/><path d="M300 0 L0 300" pathLength="1000"/><path d="M150 0 L300 150 L150 300 L0 150 Z" pathLength="1000"/></g>`);
  out.push(`<g${numerals ? '' : ' style="display:none"'} font-family="Anek Latin" font-size="11" font-weight="500" fill="${ink}" text-anchor="middle">`);
  for (let h = 1; h <= 12; h++) {
    const [x, y] = NUM[h]; const fill = lit === h && litGlyph ? ` fill="${litGlyph}"` : '';
    out.push(`<text x="${x}" y="${y}"${fill}>${(lagnaSign + h - 1) % 12 + 1}</text>`);
  }
  out.push('</g>');
  out.push(`<g class="chips" lang="hi" font-family="Anek Devanagari" font-size="${chip}" font-weight="700" fill="${ink}" text-anchor="middle">`);
  for (let h = 1; h <= 12; h++) {
    const names = occupants[h] || []; const pts = layout(h, names.length);
    names.forEach((g, i) => {
      let [x, y] = pts[i]; let glyph = DEV[g];
      if (retro.includes(g)) glyph = `(${glyph})`;
      let attrs = '';
      if (lit === h && litGlyph) attrs += ` fill="${litGlyph}"`;
      if (litGraha === g && litSize) { attrs += ` font-size="${litSize}"`; y += 3; }
      out.push(`<text x="${x}" y="${y + 5}"${attrs}>${glyph}</text>`);
    });
  }
  out.push('</g></svg>');
  return out.join('');
}

export function dashaLine(c) { const r = c.dasha.running; return r ? `${r.maha}, ${r.antar} antar` : 'No period running'; }
const fmtD = (d) => E.fmt(d, '%-d %b %Y');
const fmtM = (d) => E.fmt(d, '%b %Y');
const fmtY = (d) => E.fmt(d, '%Y');
const fmtMy = (d) => E.fmt(d, '%b %y');

// ---------- home: onboarding, one page ----------

/** 20121990 typed becomes 20/12/1990 as it goes; a deleted slash stays deleted. */
export function maskDate(v, deleting = false) {
  const d = v.replace(/\D/g, '').slice(0, 8);
  let out = d.slice(0, 2);
  if (d.length > 2 || (d.length === 2 && !deleting)) out += '/' + d.slice(2, 4);
  if (d.length > 4 || (d.length === 4 && !deleting)) out += '/' + d.slice(4, 8);
  return out;
}

/** 716 typed becomes 7:16, 1216 becomes 12:16, on a twelve-hour clock. */
export function maskTime(v, deleting = false) {
  const d = v.replace(/\D/g, '').slice(0, 4);
  if (!d) return '';
  let h, m;
  if (d[0] === '0' || d[0] === '1') {
    if (d.length < 2) return d;
    const two = +d.slice(0, 2);
    if (two >= 1 && two <= 12) { h = d.slice(0, 2); m = d.slice(2, 4); } else { h = d[0]; m = d.slice(1, 3); }
  } else { h = d[0]; m = d.slice(1, 3); }
  return m.length || !deleting ? h + ':' + m : h;
}

export const HOME_CSS = `
.field{background:transparent;border:0;border-radius:0;padding:6px 0 8px;width:100%;outline:none;font-weight:800;font-stretch:125%;font-size:44px;line-height:1;letter-spacing:-.03em;text-transform:uppercase}
.field::placeholder{color:inherit;opacity:.3;font-weight:500;font-stretch:90%}
.fld{display:flex;flex-direction:column;gap:8px}.fld .lab{transition:opacity .3s}.fld:focus-within .lab{opacity:1}
.sect{margin-top:48px;display:flex;flex-direction:column;gap:24px}
.note{margin:0;font-size:15px;line-height:1.4}
.coord{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.coord input{background:transparent;border:0;padding:4px 0;font-size:17px;font-weight:500;outline:none;width:100%}
.coord input::placeholder{color:inherit;opacity:.35}
.err{margin:0;font-size:15px;line-height:1.4;font-weight:600}
.trow{display:flex;align-items:center;gap:16px}.trow .field{flex:1;min-width:0}
.ap{background:transparent;border:0;padding:8px 0;min-height:44px;cursor:pointer;display:inline-flex;align-items:center;gap:8px;font-size:22px;line-height:1;letter-spacing:-.02em;text-transform:uppercase;font-weight:800;font-stretch:125%}
.ud{fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;opacity:.6}
.ap:focus-visible,.sgr:focus-visible{outline:2px solid currentColor;outline-offset:3px}
.sug{display:flex;flex-direction:column;margin-top:2px}.sug[hidden]{display:none}
.sgr{display:flex;justify-content:space-between;align-items:baseline;gap:16px;width:100%;background:transparent;border:0;padding:10px 0;min-height:44px;cursor:pointer;text-align:left}
.sgr .n{font-size:20px;line-height:1;letter-spacing:-.03em;text-transform:uppercase;font-weight:800;font-stretch:125%}.sgr .d{font-size:13px;font-weight:500;opacity:.7;text-align:right}
`;

export function home(error = '', q = {}, step = 0) {
  const v = (k) => esc(q[k] || '');
  const ampm = (q.ampm || '').toUpperCase() === 'PM' ? 'PM' : 'AM';
  const err = error ? `<p class="err rise">${esc(error)}</p>` : '';
  const errWhen = step === 2 ? '' : err, errWhere = step === 2 ? err : '';  // the message sits by the field it is about
  const body = `<div class="col">
<div class="top"><a class="small" href="saved" style="opacity:.7">Saved charts</a><span class="dev" lang="hi">जन्म</span></div>
<form method="post" action="chart" id="ob" autocomplete="off" novalidate>
<section class="sect rise" style="margin-top:22px"><h1 class="hero">Who is this</h1>
<div class="fld"><label class="lab" for="name">First name</label><input class="field" id="name" name="name" value="${v('name')}" autocomplete="given-name" enterkeyhint="next"></div>
</section>
<section class="sect rise" style="animation-delay:.08s"><h2 class="h2">Born when</h2>
<div class="fld"><label class="lab" for="date">Date of birth</label><input class="field" id="date" name="date" value="${v('date')}" placeholder="DD/MM/YYYY" inputmode="numeric" maxlength="10" enterkeyhint="next"></div>
<div class="fld"><label class="lab" for="time">Time, as exact as you have</label><div class="trow"><input class="field" id="time" name="time" value="${v('time')}" placeholder="HH:MM" inputmode="numeric" maxlength="5" enterkeyhint="next"><button type="button" class="ap" id="ap" aria-label="${ampm}, tap for ${ampm === 'PM' ? 'AM' : 'PM'}"><span id="ap-v">${ampm}</span><svg class="ud" viewBox="0 0 10 16" width="10" height="16" aria-hidden="true"><path d="M1.5 6 L5 2.5 L8.5 6"/><path d="M1.5 10 L5 13.5 L8.5 10"/></svg></button></div><input type="hidden" name="ampm" id="ampm" value="${ampm}"></div>
${errWhen}<p class="note">Ten minutes moves the lagna about 2°30′.</p></section>
<section class="sect rise" style="animation-delay:.16s"><h2 class="h2">Born where</h2>
<div class="fld"><label class="lab" for="place">City of birth</label><input class="field" id="place" name="place" value="${v('place')}" enterkeyhint="go" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="sug"><div class="sug" id="sug" role="listbox" aria-label="Cities" hidden></div></div>
<div class="fld"><span class="lab">Or latitude, longitude, UTC offset at birth</span><div class="coord"><input name="lat" value="${v('lat')}" placeholder="26.152" aria-label="Latitude" inputmode="decimal"><input name="lon" value="${v('lon')}" placeholder="85.897" aria-label="Longitude" inputmode="decimal"><input name="tz" value="${v('tz')}" placeholder="+5:30" aria-label="UTC offset"></div></div>
${errWhere}<p class="note">The city gives longitude, latitude and the time zone in force that year. Rasi chart, Lahiri.</p></section>
<div class="foot" style="margin-top:36px"><button type="submit" class="ulink" id="draw">Draw it</button></div>
</form>
</div>`;
  const mount = (signal, ctx) => {
    const $ = (id) => document.getElementById(id);
    const form = $('ob'), name = $('name'), date = $('date'), time = $('time'), ampmIn = $('ampm'), ap = $('ap'), apv = $('ap-v'), place = $('place'), sug = $('sug'), draw = $('draw');
    // the separators appear as you type and go when you delete; a finished field hands over to the next
    const mask = (el, fn, done) => el.addEventListener('input', (e) => {
      const del = (e.inputType || '').startsWith('delete');
      const out = fn(el.value, del);
      if (out !== el.value) el.value = out;
      if (!del) done(out);
    });
    mask(date, maskDate, (out) => { if (out.length === 10) time.focus(); });
    mask(time, maskTime, (out) => { if (/^\d{1,2}:\d{2}$/.test(out)) ap.focus(); });
    // AM or PM: a tap flips it, the arrows on the keyboard set it
    const setAp = (val) => { ampmIn.value = val; apv.textContent = val; ap.setAttribute('aria-label', `${val}, tap for ${val === 'PM' ? 'AM' : 'PM'}`); };
    ap.addEventListener('click', () => setAp(ampmIn.value === 'AM' ? 'PM' : 'AM'));
    const arrows = (e) => { if (e.key === 'ArrowUp') { e.preventDefault(); setAp('AM'); } else if (e.key === 'ArrowDown') { e.preventDefault(); setAp('PM'); } };
    time.addEventListener('keydown', arrows); ap.addEventListener('keydown', arrows);
    // cities the gazetteer knows, offered as you type
    let items = [], seq = 0;
    const show = () => {
      sug.innerHTML = items.map((it, i) => `<button type="button" class="sgr" role="option" id="sug-${i}" data-i="${i}"><span class="n">${esc(it.name)}</span><span class="d">${esc(it.region)}</span></button>`).join('');
      sug.hidden = !items.length; place.setAttribute('aria-expanded', items.length ? 'true' : 'false');
    };
    const pick = (it) => { place.value = `${it.name}, ${it.region}`; items = []; show(); draw.focus(); };
    place.addEventListener('input', () => {
      const my = ++seq, text = place.value.trim();
      if (text.length < 2) { items = []; show(); return; }
      ctx.suggest(text).then((list) => { if (my === seq) { items = list; show(); } }).catch(() => {});
    });
    sug.addEventListener('click', (e) => { const b = e.target.closest('.sgr'); if (b) pick(items[+b.dataset.i]); });
    place.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' && items.length) { e.preventDefault(); sug.firstElementChild.focus(); } });
    sug.addEventListener('keydown', (e) => {
      const b = e.target.closest('.sgr'); if (!b) return;
      if (e.key === 'ArrowDown' && b.nextElementSibling) { e.preventDefault(); b.nextElementSibling.focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); (b.previousElementSibling || place).focus(); }
    });
    // Enter moves down the page; in the city it takes the first suggestion, and with none it draws
    form.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      if (e.target === ap) { e.preventDefault(); place.focus(); return; }
      if (e.target.tagName === 'BUTTON') return;
      if (e.target === name) { e.preventDefault(); date.focus(); }
      else if (e.target === date) { e.preventDefault(); time.focus(); }
      else if (e.target === time) { e.preventDefault(); ap.focus(); }
      else if (e.target === place && items.length) { e.preventDefault(); pick(items[0]); }
    });
    form.addEventListener('submit', (e) => { e.preventDefault(); items = []; show(); const q = {}; new FormData(form).forEach((val, k) => { q[k] = String(val); }); ctx.draw(q); });
    if (error) { const el = step === 2 ? place : date; el.focus(); el.scrollIntoView({ block: 'center' }); }
    else name.focus();
  };
  return page('Your chart', body, OFF, INK, HOME_CSS, mount);
}

// ---------- saved charts ----------

export function saved(index) {
  const groups = [];
  for (const r of index) if (!groups.includes(r.category)) groups.push(r.category);
  if (groups.includes('Your charts')) { groups.splice(groups.indexOf('Your charts'), 1); groups.unshift('Your charts'); }
  let rows = '';
  for (const g of groups) {
    rows += `<h2 class="h2" style="margin-top:40px">${esc(g)}</h2><div style="margin-top:6px;display:flex;flex-direction:column">`;
    for (const r of index) {
      if (r.category !== g) continue;
      rows += `<a class="srow" href="c/${esc(r.slug)}"><span class="n">${esc(r.name)}</span><span class="d">${esc(r.lagna)} lagna · Chandra in ${esc(r.moon)}</span></a>`;
    }
    rows += '</div>';
  }
  const yours = index.filter((r) => r.category === 'Your charts').length;
  const body = `<div class="col"><div class="top"><a class="small" href="./">New chart</a><span class="dev" lang="hi">कुंडली</span></div>
<h1 class="hero rise" style="margin-top:22px">Saved charts</h1><p class="line">${index.length} charts on file${yours ? `, ${yours} of them yours, kept on this phone` : ''}. Open one to read it in Rasi, Navamsa, Dasamsa and Gochar.</p>${rows}</div>`;
  return page('Saved charts', body);
}

// ---------- the chart screen ----------

export function chart(c, slug, wk) {
  const L = c.lagna, P = c.planets, bh = byHouse(c);
  const houses = [];
  for (let h = 1; h <= 12; h++) {
    const occ = bh[h].map((g) => `${g} ${P[g].degText}`).join(', ') || 'No graha in this house';
    const lord = R.houseLordLine(h, c), read = R.houseReading(h, c);
    const open = bh[h].length ? bh[h][0] : lord.split(',')[0];
    houses.push({ dev: HOUSE_DEV[h - 1], name: HOUSE_EN[h - 1], lord, occ, read, open });
  }
  const planets = GRAHAS.map((g) => ({ name: g, dev: DEV[g], deg: P[g].degText, retro: P[g].retro, h: { d1: P[g].house, d9: P[g].d9House, d10: P[g].d10House } }));
  const today = wk.days[0];
  const moonLine = R.moonNowLine(today.moonHouse, bh[today.moonHouse]);
  const nav = R.navamsa(c), das = R.dasamsa(c);
  const data = { slug, name: c.name, lagna: { d1: L.sign, d9: L.d9, d10: L.d10 },
    lines: { d1: `${L.signName} lagna ${L.degText}`, d9: `D9, ${L.d9Name} lagna`, d10: `D10, ${L.d10Name} lagna`, gochar: `Today over your Rasi, ${today.full} ${new Date().getFullYear()}` },
    planets, houses, week: wk.days, moonLine, dashaLine: dashaLine(c) };
  const rowsD1 = GRAHAS.map((g) => `<a class="row" href="c/${esc(slug)}/graha/${g}"><span class="lab">${g}</span><span class="val">${esc(P[g].signName)} ${esc(P[g].degText)} · ${esc(P[g].nakName)} ${P[g].pada} · ${ORD[P[g].house - 1]}${P[g].retro ? ' · retrograde' : ''}${P[g].combust ? ' · combust' : ''}</span></a>`).join('');
  const r = c.dasha.running;
  const dashaRow = `<a class="row" href="c/${esc(slug)}/dasha"><span class="lab">Dasha</span><span class="val">${esc(dashaLine(c))}${r ? ', until ' + fmtD(r.antarEnd) : ''}</span></a>`;

  const vargaSection = (key, title, d, lagnaName) => {
    const rows = d.rows.map(([a, b]) => `<div class="row"><span class="lab">${esc(a)}</span><span class="val">${esc(b)}</span></div>`).join('');
    const paras = d.paras.map((p) => `<p>${esc(p)}</p>`).join('');
    return `<section class="sec" data-sec="${key}" hidden><div class="lab" style="margin-top:28px">${title} ${key.toUpperCase()}, ${esc(lagnaName)} lagna</div>` +
      `<h2 class="h2" style="margin-top:8px">${key === 'd9' ? 'Partners' : 'Career'}</h2><p class="line">${esc(d.line)}</p>` +
      `<div style="margin-top:14px;display:flex;flex-direction:column">${rows}</div><div class="paras" style="margin-top:18px">${paras}</div>` +
      `<div class="foot"><a class="ulink" href="c/${esc(slug)}/graha/${d.open}">Open ${d.open}</a><a class="small" href="c/${esc(slug)}/share/${d.open}" style="opacity:.7">Share</a></div></section>`;
  };

  const scrub = wk.days.map((d, i) => `<button type="button" class="day" data-day="${i}" aria-label="${esc(d.full)}">${d.label}</button>`).join('');
  const body = `<div class="col" id="root" style="padding-left:0;padding-right:0;overflow:hidden">
<div class="top" style="padding:0 20px"><span class="lab" id="eyebrow"></span><span class="dev" lang="hi" id="dev"></span></div>
<h1 class="hero" id="hero" style="margin:4px 20px 0"></h1>
<nav aria-label="Charts" id="tabs" style="margin:14px 20px 0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr))"></nav>
<div id="chart" style="margin-top:24px;position:relative;width:390px;height:390px">
<div class="flood" id="flood"><div class="cellfill" id="cellfill"></div></div>
<svg class="lines" viewBox="0 0 300 300" width="390" height="390" aria-hidden="true" style="position:absolute;inset:0;display:block"><path d="M0 0 L300 300" pathLength="1000" fill="none" stroke-width="1.6"/><path d="M300 0 L0 300" pathLength="1000" fill="none" stroke-width="1.6"/><path d="M150 0 L300 150 L150 300 L0 150 Z" pathLength="1000" fill="none" stroke-width="1.6" stroke-linejoin="round"/></svg>
<div id="nums"></div><div id="chips"></div><div id="hits"></div>
</div>
<div style="margin:20px 20px 0;display:flex;flex-direction:column;gap:6px;min-height:80px"><div id="sum-title" style="font-weight:700;font-stretch:125%;font-size:24px;line-height:1;letter-spacing:-.02em;text-transform:uppercase"></div><div id="sum-body" style="font-size:15px;line-height:1.35;opacity:.85"></div></div>
<div style="margin:18px 20px 0;display:flex;justify-content:space-between;align-items:flex-end">
<div style="display:flex;flex-direction:column;gap:2px"><span class="lab">Now</span><span style="font-size:15px;font-weight:500">${esc(moonLine)}</span></div>
<a href="c/${esc(slug)}/dasha" style="display:flex;flex-direction:column;gap:2px;text-align:right;text-decoration:none"><span class="lab">Dasha</span><span style="font-size:15px;font-weight:500">${esc(dashaLine(c))}</span></a></div>
<div style="padding:0 20px;display:flex;flex-direction:column">
<section class="sec" data-sec="d1"><div class="lab" style="margin-top:28px">Grahas</div><div style="margin-top:8px;display:flex;flex-direction:column">${rowsD1}${dashaRow}</div>
<div class="foot"><a class="ulink" href="c/${esc(slug)}/graha/${c.karakas.Atmakaraka}">Open ${c.karakas.Atmakaraka}</a><a class="small" href="c/${esc(slug)}/share/Chandra" style="opacity:.7">Share</a></div></section>
${vargaSection('d9', 'Navamsa', nav, L.d9Name)}
${vargaSection('d10', 'Dasamsa', das, L.d10Name)}
<section class="sec" data-sec="gochar" hidden><div class="lab" style="margin-top:28px" id="g-eyebrow"></div><h2 class="h2" style="margin-top:8px" id="g-moon"></h2><p class="line" id="g-line"></p>
<nav aria-label="Days" id="scrub" style="margin-top:12px;display:grid;grid-template-columns:repeat(7,minmax(0,1fr))">${scrub}</nav>
<div id="moves" style="margin-top:10px;display:flex;flex-direction:column"></div>
<button type="button" class="ulink" id="g-detail" aria-expanded="false" aria-controls="g-houses" style="margin-top:28px;align-self:flex-start">Detailed analysis</button>
<div id="g-houses" style="margin-top:8px;display:flex;flex-direction:column" hidden></div>
<div class="foot"><a class="ulink" href="c/${esc(slug)}/dasha">Dasha</a><a class="small" href="c/${esc(slug)}/share/Chandra" style="opacity:.7">Share</a></div></section>
</div>
<div style="padding:40px 20px 0;display:flex;justify-content:space-between"><a class="small" href="./" style="opacity:.7">New chart</a><a class="small" href="saved" style="opacity:.7">Saved charts</a></div>
</div>
<div class="sheet closed" id="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title"><div class="col" style="min-height:100vh">
<div class="top"><button type="button" class="small" id="sheet-close" style="background:transparent;border:0;padding:0;cursor:pointer">Chart</button><span class="lab" id="sheet-n"></span></div>
<div style="margin-top:26px;display:flex;flex-direction:column;gap:6px"><div class="dev26" lang="hi" id="sheet-dev" style="font-size:24px;opacity:.85"></div><h2 class="hero" id="sheet-title" style="font-size:56px;line-height:.9"></h2><div style="margin-top:10px;font-size:15px;font-weight:500" id="sheet-sign"></div><div style="font-size:15px;opacity:.8" id="sheet-occ"></div></div>
<p style="margin:26px 0 0;font-size:17px;line-height:1.45" id="sheet-read"></p>
<div class="foot"><a class="ulink" id="sheet-open" href="#">Open</a><a class="small" id="sheet-share" href="#" style="opacity:.8">Share</a></div></div></div>`;
  const css = `
.tab{background:transparent;border:0;padding:10px 0 12px;min-height:44px;cursor:pointer;text-transform:uppercase;font-size:13px;letter-spacing:.04em;transition:opacity .4s,font-stretch .45s cubic-bezier(.33,1,.32,1),font-weight .45s cubic-bezier(.33,1,.32,1);opacity:.55;font-weight:500;font-stretch:80%}
.tab[aria-pressed=true]{opacity:1;font-weight:800;font-stretch:125%}
.lines path{stroke-dasharray:1000;stroke-dashoffset:1000;animation:draw 1.1s cubic-bezier(.22,1,.36,1) forwards;transition:stroke .8s cubic-bezier(.84,.01,.18,1)}
.lines path:nth-child(2){animation-delay:.12s}.lines path:nth-child(3){animation-delay:.24s}
.num{position:absolute;transform:translate(-50%,-50%);line-height:1;font-size:12px;font-weight:500;font-stretch:75%;transition:font-stretch .6s,font-weight .6s,font-size .6s,color .4s}
.num.on{font-size:15px;font-weight:800;font-stretch:125%}
.chip[hidden]{display:none}
.chip{position:absolute;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;line-height:1;transition:left .65s cubic-bezier(.22,1,.36,1),top .65s cubic-bezier(.22,1,.36,1),color .4s,opacity .4s;animation:popc .45s cubic-bezier(.34,1.56,.64,1) both}
.chip .g{font-family:'Anek Devanagari',sans-serif;font-weight:700;font-size:17px}.chip .d{font-size:12px;font-stretch:80%;font-weight:500;margin-top:2px}
@keyframes popc{from{transform:translate(-50%,-50%) scale(.5)}to{transform:translate(-50%,-50%) scale(1)}}
.flood{position:absolute;inset:0;transition:clip-path .45s cubic-bezier(.16,1,.3,1)}
.cellfill{position:absolute;inset:0;transition:clip-path .5s cubic-bezier(.33,1,.32,1),background .8s cubic-bezier(.84,.01,.18,1)}
.hit{position:absolute;inset:0;width:390px;height:390px;background:transparent;border:0;padding:0;cursor:pointer;outline:none}.hit:focus-visible{background:rgba(255,92,52,.4)}
.sec[hidden]{display:none}
.day{background:transparent;border:0;padding:10px 0;min-height:44px;cursor:pointer;font-size:15px;opacity:.6;font-weight:500;font-stretch:80%;transition:opacity .4s,font-stretch .45s,font-weight .45s}
.day[aria-pressed=true]{opacity:1;font-weight:800;font-stretch:125%}
.mv{display:grid;grid-template-columns:64px 1fr;gap:10px;padding:7px 0;font-size:14px;line-height:1.3}.mv span:first-child{font-stretch:80%;font-weight:600;opacity:.8}
.sheet{position:fixed;inset:0;background:#141518;color:#F1F0EA;overflow:auto;z-index:5;transition:clip-path .65s cubic-bezier(.22,1,.36,1),opacity .2s,visibility 0s}
.sheet.closed{opacity:0;pointer-events:none;visibility:hidden;transition:clip-path .65s cubic-bezier(.22,1,.36,1),opacity .2s .45s,visibility 0s .65s}
.sheet>*{transition:opacity .25s .3s}.sheet.closed>*{opacity:0;transition:opacity .15s}
#sheet-read{white-space:pre-line}
#g-houses[hidden]{display:none}
.hrow{display:flex;justify-content:space-between;align-items:baseline;gap:16px;width:100%;background:transparent;border:0;padding:12px 0;min-height:44px;cursor:pointer;text-align:left;color:inherit}
.hrow .n{font-weight:800;font-stretch:125%;font-size:20px;line-height:1;letter-spacing:-.03em;text-transform:uppercase}.hrow .s{font-size:13px;font-weight:500;opacity:.7;text-align:right;white-space:nowrap;transition:opacity .3s}
.hrow[aria-expanded=true] .s{opacity:1;font-weight:700}
.hbody{display:flex;flex-direction:column;gap:12px;padding:4px 0 18px;font-size:16px;line-height:1.45}.hbody p{margin:0}.hbody[hidden]{display:none}
`;
  return page(`${c.name}: chart`, body, OFF, INK, css, (signal) => initChart(data, signal));
}

// ---------- graha reading ----------

export function graha(c, slug, g) {
  const P = c.planets, p = P[g], L = c.lagna, bh = byHouse(c);
  const n = GRAHAS.indexOf(g), nxt = GRAHAS[(n + 1) % 9];
  const verdict = R.verdict(g, c), position = R.position(g, c), rows = R.rows(g, c), paras = R.paragraphs(g, c);
  const retro = GRAHAS.filter((x) => P[x].retro);
  const aria = `Rasi chart, ${L.signName} lagna, the ${ORD[p.house - 1]} house lit with ${bh[p.house].join(', ')} inside.`;
  const svg = chartSvg(L.sign, bh, OFF, { lit: p.house, litFill: CELL[g], litGlyph: INK, retro, aria, litSize: 22, litGraha: g });
  const rowsHtml = rows.map(([a, b]) => `<div class="row"><span class="lab">${esc(a)}</span><span class="val">${esc(b)}</span></div>`).join('');
  const parasHtml = paras.map((x) => `<p>${esc(x)}</p>`).join('');
  const body = `<div class="col" style="padding-bottom:28px">
<div class="top"><a class="small" href="c/${esc(slug)}">Chart</a><span class="lab">Graha ${n + 1} of 9</span></div>
<div class="rise" style="margin-top:22px;display:flex;flex-direction:column;gap:4px"><div class="dev26" lang="hi">${DEV_FULL[g]}</div><h1 class="hero">${g}</h1><div class="h2" style="margin-top:10px">${esc(verdict)}</div><div class="line">${esc(position)}</div></div>
<div class="fig" style="margin:22px -20px 0;width:390px;height:390px">${svg}</div>
<div class="rise" style="margin-top:20px;display:flex;flex-direction:column;animation-delay:.1s">${rowsHtml}</div>
<div class="paras rise" style="margin-top:22px;animation-delay:.2s">${parasHtml}</div>
<div class="foot"><a class="ulink" href="c/${esc(slug)}/graha/${nxt}">Next, ${nxt}</a><a class="small" href="c/${esc(slug)}/share/${g}" style="opacity:.7">Share</a></div>
</div>`;
  return page(`${c.name}: ${g}`, body, INK, OFF, 'a{color:#F1F0EA}' + FIG);
}

// the 390px chart scales down on narrower phones
const FIG = '@media (max-width:389px){.fig{width:100vw!important;height:100vw!important}.fig svg{width:100%;height:100%}}';

// ---------- share card ----------

export function share(c, slug, g) {
  const P = c.planets, p = P[g], L = c.lagna, bh = byHouse(c);
  const verdict = R.verdict(g, c), line = R.shareLine(g, c);
  const position = `${p.signName} ${p.degText}, ${p.nakName} ${p.pada}, in the ${ORD[p.house - 1]}`;
  const aria = `Rasi chart with the ${ORD[p.house - 1]} house, ${p.signName}, lit and ${bh[p.house].join(' and ')} inside it`;
  const svg = chartSvg(L.sign, bh, OFF, { lit: p.house, litFill: CELL[g], litGlyph: INK, aria, size: 196, chip: 22, litSize: 34, litGraha: g, numerals: false });
  const first = c.name.split(/\s+/)[0];
  const body = `<a class="small" href="c/${esc(slug)}/graha/${g}" style="display:flex;width:390px;max-width:100%;margin:0 auto;padding:16px 20px 0;color:#F1F0EA;opacity:.7">Back</a>
<div class="card" style="width:390px;height:693px;margin:8px auto 40px;overflow:hidden;background:${INK};color:${OFF};display:flex;flex-direction:column;padding:88px 24px 90px">
<div style="display:flex;justify-content:space-between;align-items:baseline"><span style="font-weight:700;font-stretch:125%;font-size:15px;letter-spacing:.04em;text-transform:uppercase">${esc(first)}</span><span class="lab" style="font-size:13px">Rasi, Lahiri</span></div>
<div class="rise" style="margin-top:18px;display:flex;flex-direction:column;gap:4px"><div lang="hi" style="font-family:'Anek Devanagari',sans-serif;font-weight:600;font-stretch:110%;font-size:28px;line-height:1.25">${DEV_FULL[g]}</div>
<div style="font-weight:800;font-stretch:90%;font-size:56px;line-height:.86;letter-spacing:-.03em;text-transform:uppercase">${esc(verdict)}</div>
<div style="margin-top:6px;font-weight:800;font-stretch:125%;font-size:32px;line-height:.9;letter-spacing:-.03em;text-transform:uppercase">${g}</div>
<div style="margin-top:6px;font-size:17px;font-weight:500">${esc(position)}</div></div>
<div style="margin:16px auto 0;width:196px;height:196px">${svg}</div>
<p class="rise" style="margin:14px 0 0;font-size:17px;line-height:1.3;font-weight:500;animation-delay:.15s">${esc(line)}</p>
<div style="margin-top:auto;padding-top:16px"><span style="font-weight:700;font-stretch:125%;font-size:15px;letter-spacing:.04em;text-transform:uppercase">Get your chart</span></div>
</div>`;
  const css = '.chips{animation-delay:.3s}.cell{animation-delay:.5s}@media (max-width:389px){.card{width:100vw!important;height:auto!important;min-height:177.7vw}}';
  return page(`${c.name}: share ${g}`, body, INK, OFF, css);
}

// ---------- dasha ----------

export function dasha(c, slug) {
  const d = c.dasha, r = d.running, P = c.planets;
  const moonNak = P.Chandra.nakName, mahas = d.mahas, now = E.nowNaive();
  const runLord = r ? r.maha : mahas[0].lord;
  const cur = mahas.find((m) => m.lord === runLord) || mahas[0];
  const yrs = DASHA_YEARS[runLord];
  const line = `Mahadasha since ${fmtM(cur.start)}, until ${fmtM(cur.end)}, ${YEAR_WORDS[yrs] ?? yrs} of a hundred and twenty years.` + (r ? ` ${r.antar} antar now, until ${fmtM(r.antarEnd)}.` : '');
  let rows = '';
  mahas.forEach((m, i) => {
    const label = i === 0 ? `${m.lord}, balance at birth` : m.lord;
    if (m.lord === runLord && (!r || (m.start <= now && now < m.end))) {
      const sq = `<span aria-hidden="true" style="width:10px;height:10px;background:${CELL[runLord]};display:inline-block;margin-right:10px;vertical-align:1px"></span>`;
      rows += `<div class="r now"><span class="n">${sq}${esc(m.lord)}, now</span><span class="d">${fmtY(m.start)} to ${fmtY(m.end)}</span></div>`;
    } else {
      const cls = m.end <= now ? 'past' : 'next';
      rows += `<div class="r ${cls}"><span class="n">${esc(label)}</span><span class="d">${fmtY(m.start)} to ${fmtY(m.end)}</span></div>`;
    }
  });
  let antars = '';
  for (const a of cur.antars) {
    const on = r && a.lord === r.antar && a.start <= now && now < a.end;
    if (on) antars += `<div style="font-weight:700">${a.lord}, now<br><span style="font-stretch:80%;font-weight:500">${fmtMy(a.start)} to ${fmtMy(a.end)}</span></div>`;
    else antars += `<div>${a.lord}<br><span style="font-stretch:80%;opacity:.7">${fmtMy(a.start)} to ${fmtMy(a.end)}</span></div>`;
  }
  const para = R.dashaParagraph(c);
  const css = `
.r{display:grid;grid-template-columns:1fr 120px;align-items:baseline;padding:9px 0;font-size:15px;font-weight:500}.r .d{text-align:right}
.past .n{font-weight:400;font-stretch:75%}.past .d{opacity:.7}.next .n{font-weight:500;font-stretch:90%}
.now{font-weight:700;margin:0 -20px;padding:16px 20px;min-height:64px;background:#141518;color:#F1F0EA}
.now .n{font-weight:800;font-stretch:125%;font-size:24px;line-height:1;letter-spacing:-.02em;text-transform:uppercase}
`;
  const body = `<div class="col" style="padding-bottom:28px">
<div class="top"><a class="small" href="c/${esc(slug)}">Chart</a><span class="dev" lang="hi">दशा</span></div>
<div class="rise" style="margin-top:22px;display:flex;flex-direction:column;gap:4px"><span class="lab">Vimshottari, from ${esc(moonNak)}</span><div class="dev26" style="margin-top:6px">${DEV_FULL[runLord]}</div><h1 class="hero">${runLord}</h1><div class="line">${esc(line)}</div></div>
<div class="rise" style="margin-top:24px;display:flex;flex-direction:column;animation-delay:.08s">${rows}</div>
<div class="rise" style="margin-top:24px;display:flex;flex-direction:column;gap:12px;animation-delay:.16s"><span class="lab">Inside ${runLord}</span><div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px 12px;font-size:14px;line-height:1.3;font-weight:400">${antars}</div></div>
<p class="rise" style="margin:24px 0 0;font-size:17px;line-height:1.45;animation-delay:.24s">${esc(para)}</p>
<div class="foot"><a class="ulink" href="c/${esc(slug)}/graha/${runLord}">Open ${runLord}</a><a class="small" href="c/${esc(slug)}/share/${runLord}" style="opacity:.7">Share</a></div>
</div>`;
  return page(`${c.name}: dasha`, body, OFF, INK, css);
}

export function notFound() {
  return page('Not here', '<div class="col"><h1 class="hero">Not here</h1><p class="line">Nothing at this address.</p><div class="foot"><a class="ulink" href="./">Your chart</a></div></div>');
}

export function failed(message) {
  return page('Not drawn', `<div class="col"><h1 class="hero">Not drawn</h1><p class="line">The ephemeris did not load, so no chart can be computed on this phone right now. ${esc(message || '')}</p><div class="foot"><a class="ulink" href="./">Try again</a></div></div>`);
}
