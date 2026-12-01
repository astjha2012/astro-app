/* The live chart: four tabs over one chart. The chart holds still; the field floods.
   Also the North Indian geometry the static charts use: NUM, layout(). */
export const S = 390 / 300;
export const CENT = [[150, 75], [75, 25], [25, 75], [75, 150], [25, 225], [75, 275], [150, 225], [225, 275], [275, 225], [225, 150], [275, 75], [225, 25]];
export const NUM = [[150, 124], [75, 58], [57, 75], [122, 150], [57, 225], [75, 242], [150, 176], [225, 242], [243, 225], [178, 150], [243, 75], [225, 58]];
export const POLY = ['50% 0%,75% 25%,50% 50%,25% 25%', '0% 0%,50% 0%,25% 25%,25% 25%', '0% 0%,25% 25%,0% 50%,0% 50%', '0% 50%,25% 25%,50% 50%,25% 75%', '0% 50%,25% 75%,0% 100%,0% 100%', '0% 100%,25% 75%,50% 100%,50% 100%', '50% 50%,75% 75%,50% 100%,25% 75%', '50% 100%,75% 75%,100% 100%,100% 100%', '100% 50%,75% 75%,100% 100%,100% 100%', '50% 50%,75% 25%,100% 50%,75% 75%', '100% 0%,75% 25%,100% 50%,100% 50%', '50% 0%,100% 0%,75% 25%,75% 25%'];
const TABS = { d1: { field: '#F1F0EA', ink: '#141518', label: 'Rasi', dev: 'राशि' }, d9: { field: '#E6EA4F', ink: '#141518', label: 'Navamsa', dev: 'नवांश' }, d10: { field: '#0A14E8', ink: '#F1F0EA', label: 'Dasamsa', dev: 'दशांश' }, gochar: { field: '#141518', ink: '#F1F0EA', label: 'Gochar', dev: 'गोचर' } };
const ORDER = ['d1', 'd9', 'd10', 'gochar'];
const SIGNS = ['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrischika', 'Dhanu', 'Makara', 'Kumbha', 'Meena'];
const LORDS = ['Mangal', 'Shukra', 'Budha', 'Chandra', 'Surya', 'Budha', 'Shukra', 'Mangal', 'Guru', 'Shani', 'Shani', 'Guru'];
const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th', '11th', '12th'];
const DIA = { 1: [150, 75], 4: [75, 150], 7: [150, 225], 10: [225, 150] };

export function rowsOf(n, cap) { const r = []; while (n > 0) { const k = Math.min(cap, n); r.push(k); n -= k; } return r; }
/** Glyph positions (300-unit box) for n grahas in a house. */
export function layout(house, n) {
  if (!n) return [];
  let pts = [], rows, ys, i, j;
  if (DIA[house]) {
    const cx = DIA[house][0], cy = DIA[house][1]; rows = rowsOf(n, 3);
    ys = rows.length === 1 ? [cy] : rows.map((_, k) => cy - 11 * (rows.length - 1) + 22 * k);
    for (i = 0; i < rows.length; i++) for (j = 0; j < rows[i]; j++) pts.push([rows[i] === 1 ? cx : cx - 11 * (rows[i] - 1) + 22 * j, ys[i]]);
    return pts;
  }
  if (house === 2 || house === 12 || house === 6 || house === 8) {
    rows = n <= 3 ? rowsOf(n, 3) : n <= 5 ? [Math.min(3, n - 2), 2] : [3, 3];
    ys = rows.length === 1 ? [34] : [22, 44];
    for (i = 0; i < rows.length; i++) for (j = 0; j < rows[i]; j++) pts.push([rows[i] === 1 ? 75 : 75 - 11 * (rows[i] - 1) + 22 * j, ys[i]]);
    if (house === 12 || house === 8) pts = pts.map((p) => [300 - p[0], p[1]]);
    if (house === 6 || house === 8) pts = pts.map((p) => [p[0], 300 - p[1]]);
    return pts;
  }
  if (n <= 3) { ys = { 1: [75], 2: [61, 89], 3: [53, 75, 97] }[n]; pts = ys.map((y) => [25, y]); }
  else { ys = n <= 4 ? [61, 89] : [53, 75, 97]; const xs = [14, 36]; for (i = 0; i < ys.length; i++) for (j = 0; j < 2; j++) pts.push([xs[j], ys[i]]); pts = pts.slice(0, n); }
  if (house === 11 || house === 9) pts = pts.map((p) => [300 - p[0], p[1]]);
  if (house === 5 || house === 9) pts = pts.map((p) => [p[0], 300 - p[1]]);
  return pts;
}

/** Wire the chart screen. D is the chart data; `signal` aborts the document-level listeners when the screen goes. */
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function initChart(D, signal) {
  const state = { tab: 'd1', active: null, day: 0, sheet: false };
  const $ = (id) => document.getElementById(id);
  let t;
  function key() { return state.tab === 'gochar' ? 'd1' : state.tab; }
  function lagna() { return D.lagna[key()]; }
  function occupants(h, k) { return D.planets.filter((p) => p.h[k || key()] === h); }
  function occText(h) {
    const list = occupants(h);
    if (state.tab === 'gochar') {
      const day = D.week[state.day], tr = Object.keys(day.planets).filter((g) => day.planets[g].house === h);
      return (tr.length ? tr.join(', ') + ' passing' : 'Nothing passing') + (list.length ? '. Natal: ' + list.map((p) => p.name).join(', ') : '');
    }
    if (!list.length) return 'No graha in this house';
    return list.map((p) => p.name + (state.tab === 'd1' ? ' ' + p.deg : '')).join(', ');
  }
  function lordLine(h) {
    const name = LORDS[(lagna() + h - 1) % 12];
    const lp = D.planets.filter((p) => p.name === name)[0], lh = lp.h[key()];
    return name + (lh === h ? ', here' : ', in the ' + ORD[lh - 1]);
  }

  // build once
  ORDER.forEach((id) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'tab'; b.textContent = TABS[id].label; b.dataset.tab = id;
    b.addEventListener('click', () => { state.tab = id; state.sheet = false; render(); });
    $('tabs').appendChild(b);
  });
  const nums = [], hits = [];
  for (let i = 0; i < 12; i++) {
    const n = document.createElement('span'); n.className = 'num'; n.setAttribute('aria-hidden', 'true');
    n.style.left = Math.round(NUM[i][0] * S) + 'px'; n.style.top = Math.round(NUM[i][1] * S) + 'px'; $('nums').appendChild(n); nums.push(n);
    const h = document.createElement('button'); h.type = 'button'; h.className = 'hit'; h.style.clipPath = 'polygon(' + POLY[i] + ')';
    h.addEventListener('click', () => tap(i + 1));
    $('hits').appendChild(h); hits.push(h);
  }
  const chips = {};
  D.planets.forEach((p, i) => {
    const c = document.createElement('div'); c.className = 'chip'; c.setAttribute('aria-hidden', 'true'); c.style.animationDelay = (i * 0.04) + 's';
    c.innerHTML = '<span class="g" lang="hi">' + (p.retro ? '(' + p.dev + ')' : p.dev) + '</span><span class="d"></span>';
    $('chips').appendChild(c); chips[p.name] = c;
  });
  const tchips = {};
  Object.keys(D.week[0].planets).forEach((g, i) => {
    const p = D.planets.filter((q) => q.name === g)[0];
    const c = document.createElement('div'); c.className = 'chip'; c.setAttribute('aria-hidden', 'true'); c.style.animationDelay = (0.5 + i * 0.04) + 's'; c.hidden = true;
    c.innerHTML = '<span class="g" lang="hi">' + p.dev + '</span>'; $('chips').appendChild(c); tchips[g] = c;
  });
  document.querySelectorAll('#scrub .day').forEach((b) => b.addEventListener('click', () => { state.day = +b.dataset.day; render(); }));
  $('sheet-close').addEventListener('click', () => { state.sheet = false; render(); });
  // the detailed transit analysis: closed by default, one row per house, each row opens its reading
  const detail = $('g-detail'), housesEl = $('g-houses'), openRows = new Set(); let detailOpen = false;
  function renderHouses() {
    const day = D.week[state.day];
    housesEl.innerHTML = day.houses.map((H) => '<button type="button" class="hrow" data-h="' + H.house + '" aria-expanded="' + openRows.has(H.house) + '" aria-controls="hb-' + H.house + '"><span class="n">' + esc(D.houses[H.house - 1].name) + '</span><span class="s">' + esc(H.status) + (H.active ? ' · active' : '') + '</span></button><div class="hbody" id="hb-' + H.house + '"' + (openRows.has(H.house) ? '' : ' hidden') + '>' + H.paras.map((p) => '<p>' + esc(p) + '</p>').join('') + '</div>').join('');
  }
  if (detail) {
    detail.addEventListener('click', () => { detailOpen = !detailOpen; detail.setAttribute('aria-expanded', String(detailOpen)); housesEl.hidden = !detailOpen; if (detailOpen) renderHouses(); });
    housesEl.addEventListener('click', (e) => { const b = e.target.closest('.hrow'); if (!b) return; const h = +b.dataset.h; if (openRows.has(h)) openRows.delete(h); else openRows.add(h); renderHouses(); });
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && state.sheet) { state.sheet = false; render(); } }, { signal });

  function tap(h) {
    if (state.active === h && (state.tab === 'd1' || state.tab === 'gochar')) { state.sheet = true; render(); setTimeout(() => $('sheet-close').focus(), 0); return; }
    state.active = h; state.sheet = false; render();
  }
  function cellPx(h) {
    const r = $('chart').getBoundingClientRect();
    return 'polygon(' + POLY[h - 1].split(',').map((pt) => { const p = pt.trim().split(' ').map(parseFloat); return (r.left + p[0] / 100 * r.width) + 'px ' + (r.top + p[1] / 100 * r.height) + 'px'; }).join(',') + ')';
  }
  function fit() { const el = $('chart'); if (!el) return; el.style.zoom = Math.min(1, document.documentElement.clientWidth / 390); }
  window.addEventListener('resize', fit, { signal }); fit();

  function render() {
    t = TABS[state.tab]; const k = key(), lg = lagna(), a = state.active;
    document.body.style.background = t.field; document.body.style.color = t.ink;
    $('eyebrow').textContent = D.name.split(' ')[0] + ', ' + D.lines[state.tab]; $('dev').textContent = t.dev; $('hero').textContent = t.label;
    [...$('tabs').children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.tab === state.tab ? 'true' : 'false'));
    document.querySelectorAll('.lines path').forEach((p) => p.setAttribute('stroke', t.ink));
    nums.forEach((n, i) => { const on = a === i + 1; n.textContent = (lg + i) % 12 + 1; n.className = 'num' + (on ? ' on' : ''); n.style.color = on ? t.field : t.ink; });
    hits.forEach((h, i) => h.setAttribute('aria-label', 'House ' + (i + 1) + ', ' + SIGNS[(lg + i) % 12] + ', ' + occText(i + 1)));
    $('cellfill').style.background = t.ink;
    $('flood').style.clipPath = a ? 'inset(0 0 0 0)' : 'inset(0 0 100% 0)';
    $('cellfill').style.clipPath = a ? 'polygon(' + POLY[a - 1] + ')' : 'polygon(50% 50%,50% 50%,50% 50%,50% 50%)';
    // natal chips
    const byH = {}; D.planets.forEach((p) => { (byH[p.h[k]] = byH[p.h[k]] || []).push(p); });
    const gochar = state.tab === 'gochar';
    Object.keys(byH).forEach((h) => {
      const pts = layout(+h, byH[h].length);
      byH[h].forEach((p, i) => {
        const c = chips[p.name], x = pts[i][0], y = pts[i][1] + (gochar ? -12 : 0);
        c.style.left = Math.round(x * S) + 'px'; c.style.top = Math.round(y * S) + 'px';
        c.style.color = (+h === a) ? t.field : t.ink; c.style.opacity = gochar ? .45 : 1;
        c.querySelector('.d').textContent = state.tab === 'd1' ? p.deg : ''; c.querySelector('.d').style.display = state.tab === 'd1' ? '' : 'none';
      });
    });
    // transit chips
    const day = D.week[state.day], tbyH = {};
    Object.keys(day.planets).forEach((g) => { const h = day.planets[g].house; (tbyH[h] = tbyH[h] || []).push(g); });
    Object.keys(tchips).forEach((g) => { tchips[g].hidden = !gochar; });
    if (gochar) Object.keys(tbyH).forEach((h) => {
      const pts = layout(+h, tbyH[h].length);
      tbyH[h].forEach((g, i) => {
        const c = tchips[g]; c.style.left = Math.round(pts[i][0] * S) + 'px'; c.style.top = Math.round((pts[i][1] + 14) * S) + 'px';
        c.style.color = g === 'Chandra' ? '#FF5C34' : (+h === a ? t.field : t.ink); c.style.opacity = 1;
      });
    });
    // summary
    const H = a ? D.houses[a - 1] : null;
    $('sum-title').textContent = a ? H.name + ', ' + SIGNS[(lg + a - 1) % 12] : 'Tap a house';
    $('sum-body').textContent = a ? (gochar ? day.houses[a - 1].summary + ' Tap it again to read.' : occText(a) + '. ' + (state.tab === 'd1' ? 'Tap it again to read.' : 'Lord ' + lordLine(a) + '. Readings open from Rasi.')) : 'The chart stays; the field changes. Rasi, Navamsa, Dasamsa and today.';
    // sections
    document.querySelectorAll('.sec').forEach((s) => { s.hidden = s.dataset.sec !== state.tab; });
    if (gochar) {
      $('g-eyebrow').textContent = 'Gochar over your Rasi, ' + day.full; $('g-moon').textContent = day.moonSign; $('g-line').textContent = 'Moon in your ' + ORD[day.moonHouse - 1];
      document.querySelectorAll('#scrub .day').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.day === state.day ? 'true' : 'false'));
      $('moves').innerHTML = day.moves.map(() => '<div class="mv"><span></span><span></span></div>').join('');
      [...$('moves').children].forEach((row, i) => { row.children[0].textContent = day.moves[i][0]; row.children[1].textContent = day.moves[i][1]; });
      if (detail && detailOpen) renderHouses();
    }
    // sheet
    const sh = $('sheet');
    if (state.sheet && H) {
      $('sheet-n').textContent = 'House ' + a + ' of 12' + (gochar ? ', ' + day.full : ''); $('sheet-dev').textContent = H.dev + ' भाव'; $('sheet-title').textContent = H.name;
      $('sheet-sign').textContent = SIGNS[(lg + a - 1) % 12] + '. Lord ' + H.lord + '.'; $('sheet-occ').textContent = gochar ? occText(a) : H.occ; $('sheet-read').textContent = gochar ? day.houses[a - 1].paras.join('\n\n') : H.read;
      $('sheet-open').textContent = 'Open ' + H.open; $('sheet-open').setAttribute('href', 'c/' + D.slug + '/graha/' + H.open); $('sheet-share').setAttribute('href', 'c/' + D.slug + '/share/' + H.open);
      sh.style.clipPath = cellPx(a); sh.classList.remove('closed'); void sh.offsetWidth;
      sh.style.clipPath = 'polygon(0px 0px,' + innerWidth + 'px 0px,' + innerWidth + 'px ' + innerHeight + 'px,0px ' + innerHeight + 'px)';
    } else if (!sh.classList.contains('closed')) {
      if (a) sh.style.clipPath = cellPx(a); sh.classList.add('closed');
    }
  }
  render();
}
