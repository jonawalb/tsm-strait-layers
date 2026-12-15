// Monthly small multiples on one shared month axis: JSO ship-passages (optionally stacked by strait),
// JASDF scrambles, JCG Senkaku presence and Taiwan MND counts. Event markers run through every panel;
// JSO reporting-practice changes are faint dashed lines labelled R1..R5.
import { el, escapeHtml as esc } from '../../../shared/js/mapkit.js';
import { MONTHS, STRAITS, SERIES, EVENTS, BREAKS, monthName, nice, fmtV } from './model.js';

const W = 1000, ML = 46, MR = 14, EV_ROW = 15, PH = 58, HEAD = 17, GAP = 12, AX = 34;
const IW = W - ML - MR;

export function createChart(svg, tip, { onMonth }) {
  let geo = null;

  function place(e, anchor) {
    const box = svg.parentElement.getBoundingClientRect();
    let x, y;
    if (e) { x = e.clientX - box.left; y = e.clientY - box.top; } else { const r = anchor.getBoundingClientRect(); x = r.left + r.width / 2 - box.left; y = r.bottom - box.top; }
    tip.hidden = false;
    tip.style.left = Math.max(4, Math.min(box.width - tip.offsetWidth - 4, x + 12)) + 'px';
    tip.style.top = Math.max(4, Math.min(box.height - tip.offsetHeight - 4, y + 14)) + 'px';
  }

  /** Draw the whole chart for range [a..b]. vals = seriesValues(S). */
  function update({ a, b, m, vals, show, byStrait, before, after }) {
    svg.replaceChildren();
    const n = b - a + 1, bw = IW / n;
    const xOf = i => ML + (i - a) * bw;
    const xDate = d => {
      const i = MONTHS.indexOf(d.slice(0, 7));
      const days = new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7), 0)).getUTCDate();
      return xOf(i) + bw * (+d.slice(8, 10) - .5) / days;
    };
    const inR = d => { const i = MONTHS.indexOf(d.slice(0, 7)); return i >= a && i <= b; };

    // Event marker rows: stagger markers that would overlap.
    const evs = EVENTS.map((e, k) => ({ ...e, k })).filter(e => inR(e.d) || inR(e.e));
    const last = [];
    evs.forEach(e => {
      e.x = xDate(inR(e.d) ? e.d : MONTHS[a] + '-01');
      let row = 0;
      while (last[row] != null && e.x - last[row] < 16) row++;
      last[row] = e.x; e.row = row;
    });
    const evH = Math.max(1, last.length) * EV_ROW + 8;
    const panels = SERIES.filter(s => show.has(s.key));
    const top0 = evH + 10;
    const H = top0 + panels.length * (HEAD + PH + GAP) + AX;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const bottom = H - AX;
    geo = { a, b, bw, xOf };

    const cur = el('rect', { y: top0 - 2, height: bottom - top0 + 2, class: 'ch-cur', x: -10, width: 0 }, svg);
    if (m != null && m >= a && m <= b) { cur.setAttribute('x', xOf(m)); cur.setAttribute('width', bw); }
    const bands = el('g', {}, svg);
    // Before/after windows of the readout, as thin bars above the panels.
    [['before', before], ['after', after]].forEach(([k, w]) => {
      const x0 = Math.max(w.a, a), x1 = Math.min(w.b, b);
      if (x0 > x1) return;
      el('rect', { x: xOf(x0) + 1, y: top0 - 7, width: (x1 - x0 + 1) * bw - 2, height: 4, class: `ba-${k}` }, bands);
    });

    // Exercise spans and reporting breaks behind the panels.
    evs.filter(e => e.kind === 'ex' && e.e !== e.d).forEach(e => {
      const x0 = xDate(inR(e.d) ? e.d : MONTHS[a] + '-01') - 1, x1 = xDate(inR(e.e) ? e.e : MONTHS[b] + '-28') + 1;
      el('rect', { x: x0, y: top0, width: Math.max(2, x1 - x0), height: bottom - top0, class: 'ex-band' }, bands);
    });
    const brG = el('g', { class: 'breaks' }, svg);
    BREAKS.forEach(br => {
      if (!inR(br.d)) return;
      const x = xDate(br.d);
      el('line', { x1: x, x2: x, y1: top0, y2: bottom, class: 'br-line' }, brG);
      const g = el('g', { class: 'br-mark', tabindex: 0, role: 'img', 'aria-label': `Reporting change ${br.label}, ${nice(br.d)}: ${br.short}` }, brG);
      el('text', { x, y: bottom + 28, 'text-anchor': 'middle', class: 'br-lab' }, g, br.label);
      const html = `<b>${br.label}: ${esc(br.short)}</b><span class="tt-d">${nice(br.d)}. JSO reporting change</span>${esc(br.text)}`;
      g.addEventListener('pointerenter', e => { tip.innerHTML = html; place(e); });
      g.addEventListener('pointerleave', () => { tip.hidden = true; });
      g.addEventListener('focus', () => { tip.innerHTML = html; place(null, g); });
      g.addEventListener('blur', () => { tip.hidden = true; });
    });

    // Panels.
    panels.forEach((s, p) => {
      const y0 = top0 + p * (HEAD + PH + GAP) + HEAD, yb = y0 + PH;
      const v = vals[s.key];
      let max = 0;
      for (let i = a; i <= b; i++) if (v[i]) max = Math.max(max, v[i].v);
      max = niceMax(max);
      const yOf = x => yb - x / max * PH;
      const g = el('g', { class: 'panel-g' }, svg);
      const t = el('text', { x: ML, y: y0 - 6, class: 'p-title' }, g, s.short);
      el('tspan', { class: 'p-unit', dx: 8 }, t, s.unit);
      el('line', { x1: ML, x2: W - MR, y1: yb, y2: yb, class: 'ch-base' }, g);
      el('line', { x1: ML, x2: W - MR, y1: yOf(max), y2: yOf(max), class: 'ch-grid' }, g);
      el('line', { x1: ML, x2: W - MR, y1: yOf(max / 2), y2: yOf(max / 2), class: 'ch-grid' }, g);
      el('text', { x: ML - 6, y: yOf(max) + 4, 'text-anchor': 'end', class: 'ch-tick' }, g, fmtTick(max));
      el('text', { x: ML - 6, y: yOf(max / 2) + 4, 'text-anchor': 'end', class: 'ch-tick' }, g, fmtTick(max / 2));
      el('text', { x: ML - 6, y: yb + 4, 'text-anchor': 'end', class: 'ch-tick' }, g, '0');
      let gapStart = null;
      for (let i = a; i <= b + 1; i++) {
        const d = i <= b ? v[i] : 'end';
        if (d == null && gapStart == null) gapStart = i;
        if (d != null && gapStart != null) {
          const x0 = xOf(gapStart), w = (i - gapStart) * bw;
          el('rect', { x: x0, y: y0, width: w, height: PH, class: 'nodata' }, g);
          if (w > 60) el('text', { x: x0 + w / 2, y: y0 + PH / 2 + 4, 'text-anchor': 'middle', class: 'nodata-t' }, g, 'no data');
          gapStart = null;
        }
        if (i > b || d == null) continue;
        const pad = Math.min(bw * .16, 3), x = xOf(i) + pad, w = Math.max(1, bw - 2 * pad);
        const cls = 'bar' + (d.partial ? ' part' : '');
        if (s.key === 'jso' && byStrait) {
          let y = yb;
          STRAITS.forEach(st => {
            const c = d.by[st.key] || 0;
            if (!c) return;
            const h = c / max * PH;
            el('rect', { x, y: y - h, width: w, height: h, class: cls, style: `fill:${st.color}` }, g);
            y -= h;
          });
        } else {
          const h = d.v / max * PH;
          el('rect', { x, y: yb - h, width: w, height: h, class: cls, style: `fill:${s.color}` }, g);
        }
        if (n <= 14 && d.v) el('text', { x: xOf(i) + bw / 2, y: yOf(d.v) - 3, 'text-anchor': 'middle', class: 'ch-val' }, g, fmtV(d.v, s.key));
      }
    });

    // Month axis.
    const ax = el('g', { class: 'tsm-axis' }, svg);
    for (let i = a; i <= b; i++) {
      const ym = MONTHS[i], mo = +ym.slice(5, 7);
      const lab = n <= 14 ? monthName(ym).slice(0, 3) : n <= 30 ? (mo % 3 === 1 ? monthName(ym).slice(0, 3) : '') : '';
      if (lab) el('text', { x: xOf(i) + bw / 2, y: bottom + 13, 'text-anchor': 'middle' }, ax, lab);
      if (mo === 1 || i === a) {
        el('text', { x: xOf(i) + (n > 30 ? 2 : 0), y: bottom + (n > 30 ? 13 : 26), class: 'ch-year' }, ax, ym.slice(0, 4));
        if (mo === 1 && i !== a) el('line', { x1: xOf(i), x2: xOf(i), y1: top0, y2: bottom + 4, class: 'yr-line' }, ax);
      }
    }

    // Event markers on top.
    const evG = el('g', { class: 'events' }, svg);
    evs.forEach(e => {
      const cy = 9 + e.row * EV_ROW;
      el('line', { x1: e.x, x2: e.x, y1: cy + 6, y2: bottom, class: `ev-line k-${e.kind}` }, evG);
      const g = el('g', { class: `ev k-${e.kind}`, tabindex: 0, role: 'button', 'aria-label': `Event ${e.k + 1}, ${nice(e.d)}: ${e.label}. Press Enter to show that month.` }, evG);
      el('circle', { cx: e.x, cy, r: 7 }, g);
      el('text', { x: e.x, y: cy + 3.5, 'text-anchor': 'middle' }, g, String(e.k + 1));
      const html = `<b>${esc(e.label)}</b><span class="tt-d">${nice(e.d)}${e.e !== e.d ? ' to ' + nice(e.e) : ''}</span>${esc(e.text)}`;
      const go = () => onMonth(MONTHS.indexOf(e.d.slice(0, 7)));
      g.addEventListener('click', go);
      g.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); go(); } });
      g.addEventListener('pointerenter', ev => { tip.innerHTML = html; place(ev); });
      g.addEventListener('pointerleave', () => { tip.hidden = true; });
      g.addEventListener('focus', () => { tip.innerHTML = html; place(null, g); });
      g.addEventListener('blur', () => { tip.hidden = true; });
    });

    // Month hover/click columns (keyboard users pick months with the time bar slider).
    const hits = el('g', {}, svg);
    for (let i = a; i <= b; i++) {
      const r = el('rect', { x: xOf(i), y: top0, width: bw, height: bottom - top0, class: 'ch-hit' }, hits);
      r.addEventListener('click', () => onMonth(i));
      r.addEventListener('pointerenter', e => monthTip(i, e));
      r.addEventListener('pointermove', e => monthTip(i, e));
      r.addEventListener('pointerleave', () => { tip.hidden = true; });
    }
    function monthTip(i, e) {
      tip.innerHTML = `<b>${monthName(MONTHS[i], true)}</b>` + panels.map(s => {
        const d = vals[s.key][i];
        return `<span class="tt-d">${esc(s.short)}: ${d ? fmtV(d.v, s.key) : 'no data'}${d?.partial ? ` (partial: ${esc(d.partial)})` : ''}</span>` +
          (d?.extra ? `<small>${esc(d.extra)}</small>` : '');
      }).join('') + '<small>Click to show this month on the map</small>';
      place(e);
    }
  }
  return { update };
}

function niceMax(v) {
  if (v <= 0) return 4;
  const p = 10 ** Math.floor(Math.log10(v)), f = v / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 4 ? 4 : f <= 5 ? 5 : 10) * p;
}
const fmtTick = v => (v < 10 && v % 1 ? v.toFixed(1) : String(Math.round(v)));
