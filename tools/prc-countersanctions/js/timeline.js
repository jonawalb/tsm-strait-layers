// Paired timeline: U.S. announcements above the axis (sized by dollars), PRC actions below (coloured by issuing body),
// with a connector wherever the PRC text names the event or TSM infers it from "recently announced".
import { el, escapeHtml } from '../../../shared/js/mapkit.js';
import { BODY, KIND, LINK, dateT, fmtD, fmtM } from './model.js';

const T0 = Date.UTC(2019, 0, 1), T1 = Date.UTC(2027, 0, 1);
const EV_COLOR = { fms: 'var(--us)', pda: 'var(--c7)', law: 'var(--c8)', visit: 'var(--c3)' };

export function createTimeline(svg, tip, { onSelect }) {
  const box = svg.parentElement;
  let events = [], actions = [], shown = new Set(), sel = null;

  function showTip(evt, html) {
    tip.innerHTML = html; tip.hidden = false;
    const r = box.getBoundingClientRect();
    const x = evt.clientX != null && evt.clientX ? evt.clientX - r.left : (evt.target.getBoundingClientRect().left - r.left);
    const y = evt.clientY ? evt.clientY - r.top : (evt.target.getBoundingClientRect().top - r.top);
    tip.style.left = Math.max(0, Math.min(x + 12, r.width - 290)) + 'px';
    tip.style.top = (y + 14) + 'px';
  }
  const hideTip = () => { tip.hidden = true; };

  function dot(g, { label, html, cls, onGo }) {
    const d = el('g', { class: cls, tabindex: 0, role: 'button', 'aria-label': label }, g);
    d.addEventListener('mousemove', e => showTip(e, html));
    d.addEventListener('mouseleave', hideTip);
    d.addEventListener('focus', e => showTip(e, html));
    d.addEventListener('blur', hideTip);
    d.addEventListener('click', () => { hideTip(); onGo(); });
    d.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hideTip(); onGo(); } });
    return d;
  }

  function draw() {
    svg.textContent = '';
    const W = Math.max(300, box.clientWidth);
    const narrow = W < 560;
    const LW = narrow ? 4 : 92, PADR = 14;
    const X = t => LW + (t - T0) / (T1 - T0) * (W - LW - PADR);
    const step = narrow ? 7 : 9;

    // PRC stacks: actions in the same horizontal bucket stack downward.
    // Greedy rows: each mark takes the first row where it clears the previous mark.
    const rowEnd = [];
    const pos = actions.map(a => {
      const x = X(dateT(a.date));
      let n = rowEnd.findIndex(e => x - e >= step + 2);
      if (n < 0) { n = rowEnd.length; rowEnd.push(x); } else rowEnd[n] = x;
      return { a, x, n: n + 1 };
    });
    const maxN = Math.max(1, rowEnd.length);
    const US_H = narrow ? 92 : 112, GAP = narrow ? 44 : 26;
    const AXIS = 18 + US_H;
    const PRC_TOP = AXIS + GAP;
    const H = PRC_TOP + 14 + maxN * step * 1.6 + 18;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('height', H);

    // Years
    const ax = el('g', { class: 'tl-axis' }, svg);
    for (let y = 2019; y <= 2026; y++) {
      const x = X(Date.UTC(y, 0, 1));
      if (y % 2) el('rect', { x, y: 14, width: X(Date.UTC(y + 1, 0, 1)) - x, height: H - 14, class: 'tl-band' }, ax);
      el('line', { x1: x, y1: 14, x2: x, y2: H }, ax);
      el('text', { x: x + 3, y: narrow ? AXIS + 14 : AXIS + GAP / 2 + 4 }, ax, narrow ? `’${String(y).slice(2)}` : String(y));
    }
    const lab = el('g', { class: 'tl-lab' }, svg);
    el('text', { x: narrow ? 4 : 0, y: 11 }, lab, narrow ? 'U.S. announcements ($ = dot area)' : 'U.S. side');
    el('text', { x: narrow ? 4 : 0, y: narrow ? AXIS + 32 : PRC_TOP + 4 }, lab, narrow ? 'PRC actions (one mark each)' : 'PRC side');
    if (!narrow) {
      el('text', { x: 0, y: 25, class: 'sub' }, lab, 'dot area = $');
      el('text', { x: 0, y: PRC_TOP + 18, class: 'sub' }, lab, 'one mark per action');
    }

    // U.S. events: circle area ~ dollars; diamonds where there is no dollar figure.
    const R = m => Math.max(3, Math.min(narrow ? 22 : 30, Math.sqrt(m) / (narrow ? 4.4 : 3.5)));
    const evPos = {};
    const ug = el('g', { class: 'tl-us' }, svg);
    // Largest first so small dots stay on top and clickable.
    [...events].sort((a, b) => (b.m || 0) - (a.m || 0)).forEach(e => {
      const x = X(dateT(e.date));
      const r = e.m ? R(e.m) : 4;
      const cy = AXIS - 4 - r;
      evPos[e.id] = { x, y: AXIS - 4 };
      const answered = shown.has(e.id);
      const html = `<b>${escapeHtml(e.title)}</b><small>${fmtD(e.date)} · ${KIND[e.kind]}</small>` +
        (e.m != null ? `<span class="tt-row">${fmtM(e.m)} in ${e.items.length} notice${e.items.length > 1 ? 's' : ''}</span>` : '') +
        `<span class="tt-row">${answered ? 'Linked to a PRC action shown below' : 'No linked PRC action in this view'}</span>`;
      const d = dot(ug, { cls: 'tl-ev' + (answered ? ' hit' : ''), html,
        label: `${fmtD(e.date)}: ${e.title}${e.m != null ? ', ' + fmtM(e.m) : ''}. ${answered ? 'Show the linked PRC action.' : 'No linked PRC action.'}`,
        onGo: () => { const a = actions.find(a => a.events.includes(e.id)); if (a) onSelect(a.id); } });
      if (e.m) el('circle', { cx: x, cy, r, fill: EV_COLOR[e.kind] }, d);
      else el('rect', { x: x - 4, y: cy - 4, width: 8, height: 8, transform: `rotate(45 ${x} ${cy})`, fill: EV_COLOR[e.kind] }, d);
    });

    // Connectors, then PRC marks on top.
    const cg = el('g', { class: 'tl-links' }, svg);
    const pg = el('g', { class: 'tl-prc' }, svg);
    pos.forEach(({ a, x, n }) => {
      const cy = PRC_TOP + 10 + (n - 1) * step * 1.6;
      for (const id of a.events) {
        const p = evPos[id];
        if (!p) continue;
        const midY = (p.y + cy) / 2;
        el('path', { d: `M${p.x},${p.y} C${p.x},${midY} ${x},${midY} ${x},${cy - 5}`, class: `tl-link ${a.link}${a.id === sel ? ' on' : ''}` }, cg);
      }
      const n0 = a.targets.length;
      const html = `<b>${escapeHtml(a.instrument)}</b><small>${fmtD(a.date)} · ${BODY[a.body].label}</small>` +
        `<span class="tt-row">${n0 ? `${n0} named target${n0 > 1 ? 's' : ''}` : escapeHtml(a.unnamed || 'No named target')}</span>` +
        `<span class="tt-row">${LINK[a.link].label}${a.lag != null ? `, ${a.lag} days after` : ''}</span>`;
      const d = dot(pg, { cls: 'tl-act' + (a.id === sel ? ' on' : ''), html,
        label: `${fmtD(a.date)}: ${BODY[a.body].label}, ${a.instrument}. ${n0} named targets. ${LINK[a.link].label}. Show details.`,
        onGo: () => onSelect(a.id) });
      const s = narrow ? 9 : 11;
      el('rect', { x: x - s / 2, y: cy - s / 2, width: s, height: s, rx: a.body === 'MFA' ? s / 2 : 1.5, fill: BODY[a.body].color }, d);
    });
  }

  new ResizeObserver(() => draw()).observe(box);
  return {
    update(ev, acts, s) {
      events = ev; actions = acts; sel = s;
      shown = new Set(acts.flatMap(a => a.events));
      draw();
    },
  };
}
