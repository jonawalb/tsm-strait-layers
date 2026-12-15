// Scatter: dollar value of the linked U.S. package (log scale) against the severity of the PRC measure (ordinal 1-5).
// Only actions with a named or inferred link to a dollar-valued announcement can be placed.
import { el, escapeHtml } from '../../../shared/js/mapkit.js';
import { BODY, LINK, SEV, SEV_SHORT, fmtD, fmtM } from './model.js';

const VMIN = 50, VMAX = 20000;
const TICKS = [100, 300, 1000, 3000, 10000];

export function createScatter(svg, tip, { onSelect }) {
  const box = svg.parentElement;
  let pts = [], sel = null;

  function showTip(evt, html) {
    tip.innerHTML = html; tip.hidden = false;
    const r = box.getBoundingClientRect();
    const t = evt.clientX ? { x: evt.clientX, y: evt.clientY } : (() => { const b = evt.target.getBoundingClientRect(); return { x: b.left, y: b.top }; })();
    tip.style.left = Math.max(0, Math.min(t.x - r.left + 12, r.width - 290)) + 'px';
    tip.style.top = (t.y - r.top + 14) + 'px';
  }
  const hideTip = () => { tip.hidden = true; };

  function draw() {
    svg.textContent = '';
    const W = Math.max(300, box.clientWidth);
    const narrow = W < 560;
    const L = narrow ? 26 : 200, R = 16, T = 12, B = 36;
    const H = narrow ? 300 : 320;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('height', H);
    const X = v => L + (Math.log10(v) - Math.log10(VMIN)) / (Math.log10(VMAX) - Math.log10(VMIN)) * (W - L - R);
    const Y = s => T + (5 - s) / 4 * (H - T - B - 16) + 8;

    const g = el('g', { class: 'sc-axis' }, svg);
    for (let s = 1; s <= 5; s++) {
      el('line', { x1: L, y1: Y(s), x2: W - R, y2: Y(s) }, g);
      el('text', { x: narrow ? 2 : L - 8, y: Y(s) + 4, 'text-anchor': narrow ? 'start' : 'end', class: 'sev' }, g, narrow ? String(s) : `${s} · ${SEV_SHORT[s]}`);
    }
    TICKS.forEach(v => {
      el('line', { x1: X(v), y1: T, x2: X(v), y2: H - B + 4, class: 'v' }, g);
      el('text', { x: X(v), y: H - B + 18, 'text-anchor': 'middle' }, g, fmtM(v).replace('.00', ''));
    });
    el('text', { x: W - R, y: H - 4, 'text-anchor': 'end', class: 'ttl' }, g, 'Value of the linked U.S. announcement (log scale)');
    if (narrow) el('text', { x: 2, y: H - 4, class: 'ttl' }, g, 'Severity');

    if (!pts.length) { el('text', { x: L + 10, y: T + 40, class: 'sc-none' }, svg, 'No actions in this view have a dollar-valued trigger.'); return; }

    // Same severity and nearby value: spread vertically so marks do not hide each other.
    const seen = {};
    const pg = el('g', { class: 'sc-pts' }, svg);
    [...pts].sort((a, b) => b.targets.length - a.targets.length).forEach(a => {
      const x = X(Math.max(VMIN, a.pkg));
      const k = `${a.sev}:${Math.round(x / 14)}`;
      const n = seen[k] = (seen[k] || 0) + 1;
      const y = Y(a.sev) + (n === 1 ? 0 : (n % 2 ? 1 : -1) * Math.ceil((n - 1) / 2) * 9);
      const r = Math.max(4.5, Math.min(16, 3 + Math.sqrt(a.targets.length) * 2.2));
      const html = `<b>${escapeHtml(a.instrument)}</b><small>${fmtD(a.date)} · ${BODY[a.body].label}</small>` +
        `<span class="tt-row">Linked U.S. value: ${fmtM(a.pkg)} (${LINK[a.link].label.toLowerCase()})</span>` +
        `<span class="tt-row">Severity ${a.sev}: ${SEV[a.sev]}</span><span class="tt-row">${a.targets.length} named targets</span>`;
      const d = el('g', { class: 'sc-pt' + (a.id === sel ? ' on' : '') + (a.link === 'recent' ? ' inf' : ''), tabindex: 0, role: 'button',
        'aria-label': `${fmtD(a.date)}, ${BODY[a.body].label}: linked value ${fmtM(a.pkg)}, severity ${a.sev}, ${a.targets.length} named targets. Show details.` }, pg);
      el('circle', { cx: x, cy: y, r, fill: BODY[a.body].color }, d);
      d.addEventListener('mousemove', e => showTip(e, html));
      d.addEventListener('focus', e => showTip(e, html));
      d.addEventListener('mouseleave', hideTip);
      d.addEventListener('blur', hideTip);
      const go = () => { hideTip(); onSelect(a.id); };
      d.addEventListener('click', go);
      d.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
  }

  new ResizeObserver(() => draw()).observe(box);
  return { update(acts, s) { pts = acts.filter(a => a.pkg != null); sel = s; draw(); } };
}
