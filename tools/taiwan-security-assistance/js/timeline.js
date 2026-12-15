// Timeline: every ledger row on a date axis, one lane per stage, fiscal years shaded.
import { el, escapeHtml } from '../../../shared/js/mapkit.js';
import { PROGRAMS, STAGE_ROW_LABEL, dateT, fmtD, fmtM } from './model.js';

const LANES = ['auth', 'app', 'ann', 'del'];
const LANE_LABEL = { auth: 'Laws: authorization', app: 'Laws: appropriation', ann: 'Executive action', del: 'Delivery reported' };
const T0 = Date.UTC(2022, 9, 1), T1 = Date.UTC(2027, 0, 1);
const ADMIN = Date.UTC(2025, 0, 20);

export function createTimeline(svg, tip, { onSelect }) {
  const box = svg.parentElement;
  let rows = [], sel = null;

  function showTip(evt, html) {
    tip.innerHTML = html; tip.hidden = false;
    const r = box.getBoundingClientRect();
    tip.style.left = Math.max(0, Math.min(evt.clientX - r.left + 12, r.width - 290)) + 'px';
    tip.style.top = (evt.clientY - r.top + 14) + 'px';
  }
  const hideTip = () => { tip.hidden = true; };

  function draw() {
    svg.textContent = '';
    const W = Math.max(300, box.clientWidth);
    const narrow = W < 560;
    const LW = narrow ? 0 : 140, PADR = 14, TOP = 30, LH = narrow ? 58 : 50;
    const X = t => LW + (t - T0) / (T1 - T0) * (W - LW - PADR);
    const H = TOP + LANES.length * LH + 8;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('height', H);

    const bg = el('g', { class: 'tl-fy' }, svg);
    for (let fy = 2023; fy <= 2027; fy++) {
      const a = Math.max(T0, Date.UTC(fy - 1, 9, 1)), b = Math.min(T1, Date.UTC(fy, 9, 1));
      if (fy % 2) el('rect', { x: X(a), y: 14, width: X(b) - X(a), height: H - 14 }, bg);
      el('text', { x: X(a) + 3, y: 11 }, bg, narrow ? `FY${String(fy).slice(2)}` : `FY${fy}`);
    }
    const ad = el('g', { class: 'tl-admin' }, svg);
    el('line', { x1: X(ADMIN), y1: 14, x2: X(ADMIN), y2: H }, ad);
    el('text', { x: X(ADMIN) + 3, y: 24 }, ad, narrow ? 'Trump' : 'Trump takes office');
    const ax = el('g', { class: 'tl-axis' }, svg);
    for (let y = 2023; y <= 2026; y++) {
      const x = X(Date.UTC(y, 0, 1));
      el('line', { x1: x, y1: TOP - 4, x2: x, y2: H }, ax);
      el('text', { x: x + 3, y: H - 2 }, ax, narrow ? `’${String(y).slice(2)}` : String(y));
    }

    LANES.forEach((ln, i) => {
      const y = TOP + i * LH;
      const g = el('g', { class: 'tl-lane' }, svg);
      el('line', { x1: LW, y1: y + LH / 2, x2: W - PADR, y2: y + LH / 2 }, g);
      el('text', { x: narrow ? 2 : 0, y: narrow ? y + 11 : y + LH / 2 + 4 }, g, LANE_LABEL[ln]);
      const lane = rows.filter(r => r.stage === ln);
      if (ln === 'del' && !lane.length) el('text', { x: LW + 6, y: y + LH / 2 + (narrow ? 2 : -6), class: 'tl-none' }, g, 'No official delivery figures found');
      const seen = {};
      lane.forEach(r => {
        const t = dateT(r.date);
        const k = Math.round(X(t) / 9);
        const n = seen[k] = (seen[k] || 0) + 1;
        const cy = y + LH / 2 + (n === 1 ? 0 : (n % 2 ? 1 : -1) * Math.ceil((n - 1) / 2) * 9) + (narrow ? 6 : 0);
        const rad = r.m ? Math.max(4, Math.min(13, Math.sqrt(r.m) / 3.4)) : 4;
        const dot = el('g', { class: 'tl-dot' + (r.id === sel ? ' on' : ''), tabindex: 0, role: 'button',
          'aria-label': `${fmtD(r.date)}: ${r.title}${r.m != null ? ', ' + fmtM(r.m) : ''}. Show details.` }, g);
        if (r.m) el('circle', { cx: X(t), cy, r: rad, fill: PROGRAMS[r.prog].color }, dot);
        else el('rect', { x: X(t) - 4, y: cy - 4, width: 8, height: 8, transform: `rotate(45 ${X(t)} ${cy})`, class: 'tl-nil' }, dot);
        const html = `<b>${escapeHtml(r.title)}</b><small>${fmtD(r.date)} · ${STAGE_ROW_LABEL[r.stage]} · ${escapeHtml(PROGRAMS[r.prog].label)}</small>` +
          (r.m != null ? `<span class="tt-row">${fmtM(r.m)}: ${escapeHtml(r.kind)}</span>` : '');
        dot.addEventListener('mousemove', e => showTip(e, html));
        dot.addEventListener('mouseleave', hideTip);
        dot.addEventListener('blur', hideTip);
        const go = () => { hideTip(); onSelect(r.id); };
        dot.addEventListener('click', go);
        dot.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      });
    });
  }

  new ResizeObserver(() => draw()).observe(box);
  return { update(r, s) { rows = r; sel = s; draw(); } };
}
