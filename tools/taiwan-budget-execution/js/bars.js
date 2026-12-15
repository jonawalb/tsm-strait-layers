// Stacked bars by fiscal year: cabinet proposal (left) vs. Legislative Yuan enacted (right),
// split into the annual MND budget, special-budget tranches and supplementary budgets.
import { el } from '../../../shared/js/mapkit.js';
import { yearStacks, money, fxFor, esc } from './model.js';

const KEYS = [['reg', 'Annual MND budget'], ['spec', 'Special budgets'], ['supp', 'Supplementary']];

export function createBars(svg, tip, readout, { onSelect }) {
  const box = svg.parentElement;
  const data = yearStacks();
  let cur = 'ntd', sel = null;

  const conv = (v, fy) => (cur === 'usd' ? v / fxFor(fy).rate : v);  // 億 NT$ or 億-equivalent US$ (both /10 = bn)

  function describe(d) {
    const line = (s, lab) => {
      const parts = KEYS.filter(([k]) => s[k] != null && s[k] > 0).map(([k, n]) => `${n} ${money(s[k], { cur, fy: d.fy })}`);
      const extra = [];
      if (s.pending && s.pending.length) extra.push(`not yet enacted: ${s.pending.join(', ')}`);
      if (s.missing.length) extra.push(`not found: ${s.missing.join(', ')}`);
      if (!parts.length && s.pending && s.pending.length) return `${lab}: not yet`;
      return `${lab}: ${parts.length ? parts.join(' + ') : 'nothing found'}${extra.length ? ` (${extra.join('; ')})` : ''}`;
    };
    const h = d.y.ey.headline, g = d.y.gdp;
    const off = h ? ` Government headline defense total: ${money(h.v, { cur, fy: d.fy })} (${h.def})${g ? `, ${g.v}% of GDP` : ''}.` : '';
    return `FY${d.fy}. ${line(d.P, 'Proposed')}. ${line(d.E, 'Enacted')}.${off}`;
  }

  function draw() {
    svg.textContent = '';
    const W = Math.max(320, box.clientWidth), narrow = W < 620;
    const H = narrow ? 260 : 300, L = narrow ? 58 : 62, R = 8, T = 14, B = 34;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('height', H);
    const maxRaw = Math.max(...data.map(d => Math.max(conv(d.pTot, d.fy), conv(d.eTot, d.fy))));
    const stepBn = cur === 'usd' ? (maxRaw / 10 > 30 ? 10 : 5) : (maxRaw / 10 > 900 ? 250 : 200);
    const max = Math.ceil(maxRaw / 10 / stepBn) * stepBn * 10;
    const Y = v => T + (1 - v / max) * (H - T - B);
    const g0 = el('g', { class: 'tsm-axis b-grid' }, svg);
    for (let v = 0; v <= max; v += stepBn * 10) {
      el('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v) }, g0);
      el('text', { x: L - 6, y: Y(v) + 4, 'text-anchor': 'end' }, g0, `${cur === 'usd' ? 'US$' : 'NT$'}${(v / 10).toLocaleString('en-US')}${v ? 'B' : ''}`);
    }
    const n = data.length, band = (W - L - R) / n, bw = Math.min(26, band * 0.34), gap = Math.max(2, band * 0.04);
    data.forEach((d, i) => {
      const cx = L + band * (i + 0.5);
      const g = el('g', { class: 'b-year' + (sel === d.fy ? ' on' : ''), tabindex: 0, role: 'button', 'aria-pressed': String(sel === d.fy), 'aria-label': describe(d) }, svg);
      el('rect', { class: 'hit', x: cx - band / 2 + 1, y: T, width: band - 2, height: H - T - B + 22 }, g);
      [['P', d.P, cx - gap / 2 - bw], ['E', d.E, cx + gap / 2]].forEach(([which, s, x]) => {
        let y0 = 0;
        for (const [k] of KEYS) {
          const v = s[k];
          if (!v) continue;
          const h = conv(v, d.fy);
          el('rect', { class: `b-${k}${which === 'P' ? ' prop' : ''}`, x, y: Y(y0 + h), width: bw, height: Math.max(0, Y(y0) - Y(y0 + h)) }, g);
          y0 += h;
        }
        // Enacted side: components still pending (or not found) shown as a hatched outline up to the proposal.
        if (which === 'E' && (s.pending.length || s.missing.length)) {
          const pTop = conv(d.pTot, d.fy);
          if (pTop > y0) el('rect', { class: 'b-pend', x: x + 0.75, y: Y(pTop), width: bw - 1.5, height: Y(y0) - Y(pTop) }, g);
        }
        el('text', { class: 'b-pe', x: x + bw / 2, y: H - B + 12, 'text-anchor': 'middle' }, g, which);
      });
      el('text', { class: 'b-fy', x: cx, y: H - 6, 'text-anchor': 'middle' }, g, narrow ? `'${String(d.fy).slice(2)}` : `FY${d.fy}`);
      g.addEventListener('click', () => select(d.fy, true));
      g.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(d.fy, true); }
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          const j = Math.max(0, Math.min(n - 1, i + (e.key === 'ArrowRight' ? 1 : -1)));
          select(data[j].fy, true);
          svg.querySelectorAll('.b-year')[j].focus();
        }
      });
      g.addEventListener('pointermove', e => showTip(e, d));
      g.addEventListener('pointerleave', () => { tip.hidden = true; });
    });
  }

  function showTip(e, d) {
    const r = box.getBoundingClientRect();
    const row = (lab, s) => `<span class="tt-d">${lab}: ${KEYS.filter(([k]) => s[k]).map(([k, nm]) => `${nm.split(' ')[0]} ${money(s[k], { cur, fy: d.fy, short: true })}`).join(' · ') || '—'}</span>`;
    tip.innerHTML = `<b>FY${d.fy}</b>${row('Proposed', d.P)}${row('Enacted', d.E)}${d.E.pending.length ? `<small>Pending: ${esc(d.E.pending.join(', '))}</small>` : ''}`;
    tip.hidden = false;
    const x = Math.min(e.clientX - r.left + 12, r.width - tip.offsetWidth - 4);
    tip.style.left = `${Math.max(4, x)}px`;
    tip.style.top = `${Math.max(0, e.clientY - r.top - tip.offsetHeight - 10)}px`;
  }

  function select(fy, user) {
    sel = fy;
    const d = data.find(x => x.fy === fy);
    svg.querySelectorAll('.b-year').forEach((g, i) => { g.classList.toggle('on', data[i].fy === fy); g.setAttribute('aria-pressed', String(data[i].fy === fy)); });
    readout.textContent = d ? describe(d) : '';
    if (user) onSelect(fy);
  }

  new ResizeObserver(() => { draw(); if (sel) select(sel, false); }).observe(box);
  return {
    setCur(c) { cur = c; draw(); if (sel) select(sel, false); },
    select: fy => select(fy, false),
    data,
  };
}
