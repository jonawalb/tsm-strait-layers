// Funnel: authorized -> appropriated -> announced -> delivered, per fiscal year or cumulative, stacked by program.
import { el, escapeHtml } from '../../../shared/js/mapkit.js';
import { FYS, PROGRAMS, STAGES, STAGE_KEYS, byId, fmtM } from './model.js';

const ORDER = ['fmf', 'pda', 'tsci', 'repl'];
const FY_NOTE = {
  2023: 'No FMF grant designated for Taiwan; State used other FMF funds.',
  2024: 'FMF obligated exceeds the $300M set-aside: the rest came from other FMF.',
  2026: 'Appropriated, but senators reported none obligated as of Dec. 2026.',
  2027: 'Fiscal year in progress: a stopgap CR runs to Dec. 11, 2026; FY2027 NDAA not enacted.',
};

export function createFunnel(svg, tip, { onPick }) {
  const box = svg.parentElement;
  let F = null, view = 'fy', sel = null;

  function showTip(evt, html) {
    tip.innerHTML = html; tip.hidden = false;
    const r = box.getBoundingClientRect();
    const x = (evt.clientX ?? r.left + r.width / 2) - r.left + 12;
    tip.style.left = Math.max(0, Math.min(x, r.width - 290)) + 'px';
    tip.style.top = ((evt.clientY ?? r.top + 40) - r.top + 14) + 'px';
  }
  const hideTip = () => { tip.hidden = true; };

  function draw() {
    if (!F) return;
    svg.textContent = '';
    const W = Math.max(300, box.clientWidth);
    const narrow = W < 560;
    const LW = narrow ? 0 : 150, VW = narrow ? 0 : 150;
    const groups = view === 'all' ? ['all'] : FYS;
    const BH = narrow ? 16 : 18, GAP = narrow ? 24 : 8, HEAD = narrow ? 40 : 34, GG = 18;
    const rowH = BH + GAP;
    const max = Math.max(...groups.map(g => F[g].auth.total), 1);
    const X0 = LW, XW = W - LW - VW - 6;
    const sx = v => v / max * XW;
    let y = 4;
    const H = groups.length * (HEAD + STAGE_KEYS.length * rowH + GG) + 4;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('height', H);

    groups.forEach(g => {
      const G = F[g];
      const gEl = el('g', { class: 'fn-group' }, svg);
      const title = g === 'all' ? `FY${FYS[0]}–FY${FYS[FYS.length - 1]} combined` : `FY${g}`;
      el('text', { x: 0, y: y + 16, class: 'fn-fy' }, gEl, title);
      const auth = G.auth.total, ann = G.ann.total;
      const gap = auth ? `${fmtM(ann)} announced or obligated = ${Math.round(ann / auth * 100)}% of the ${fmtM(auth)} authorized` : '';
      const note = g === 'all' ? gap : [gap, FY_NOTE[g]].filter(Boolean).join('. ');
      const nt = el('text', { x: narrow ? 0 : 92, y: narrow ? y + 32 : y + 16, class: 'fn-note' }, gEl, note);
      if (narrow && note.length > W / 6.2) nt.textContent = gap;
      y += HEAD;
      STAGE_KEYS.forEach(st => {
        const c = G[st];
        const by = narrow ? y + 12 : y;
        if (narrow) el('text', { x: 0, y: y + 9, class: 'fn-lab' }, gEl, STAGES[st].label);
        else el('text', { x: 0, y: by + BH - 5, class: 'fn-lab' }, gEl, STAGES[st].label);
        const bx = narrow ? 0 : X0, bw = narrow ? W - 70 : XW;
        el('rect', { x: bx, y: by, width: bw * (narrow ? 1 : 1), height: BH, class: 'fn-track' }, gEl);
        const scale = narrow ? v => v / max * bw : sx;
        let x = bx;
        if (st === 'del' && !c.reported) {
          const r = el('rect', { x: bx + 0.5, y: by + 0.5, width: Math.min(bw - 1, 120), height: BH - 1, class: 'fn-nr' }, gEl);
          r.setAttribute('aria-hidden', 'true');
          el('text', { x: bx + 8, y: by + BH - 5, class: 'fn-nrt' }, gEl, 'Not reported');
          const vt = el('text', { x: narrow ? W : bx + bw + 8, y: by + BH - 5, class: 'fn-val muted', 'text-anchor': narrow ? 'end' : 'start' }, gEl, 'no official figure');
          vt.setAttribute('aria-hidden', 'true');
        } else {
          ORDER.forEach(p => {
            const v = c.by[p];
            if (!v) return;
            const w = Math.max(1.5, scale(v));
            const ids = [...c.rows].filter(id => byId[id].prog === p);
            const seg = el('g', { class: 'fn-seg', tabindex: 0, role: 'button',
              'aria-label': `${title}, ${STAGES[st].label}, ${PROGRAMS[p].label}: ${fmtM(v)}. Show in ledger.` }, gEl);
            const isSel = sel && sel.stage === st && sel.prog === p && (sel.fy === g || (g === 'all' && sel.fy === 'all'));
            el('rect', { x, y: by, width: w, height: BH, class: 'fn-bar' + (isSel ? ' on' : ''), fill: PROGRAMS[p].color }, seg);
            const html = `<b>${escapeHtml(PROGRAMS[p].label)}: ${fmtM(v)}</b><small>${title} · ${STAGES[st].long}</small>` +
              ids.map(id => `<span class="tt-row">${escapeHtml(byId[id].title)}</span>`).join('');
            seg.addEventListener('mousemove', e => showTip(e, html));
            seg.addEventListener('mouseleave', hideTip);
            seg.addEventListener('focus', () => { const r = seg.getBoundingClientRect(); showTip({ clientX: r.left, clientY: r.bottom }, html); });
            seg.addEventListener('blur', hideTip);
            const pick = () => { hideTip(); onPick({ fy: g, stage: st, prog: p, id: ids[0] }); };
            seg.addEventListener('click', pick);
            seg.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
            x += w;
          });
          const pct = st !== 'auth' && G.auth.total ? ` · ${Math.round(c.total / G.auth.total * 100)}%` : '';
          const label = c.reported ? fmtM(c.total) + pct : 'none';
          el('text', { x: narrow ? W : Math.min(x, bx + bw) + 8, y: by + BH - 5, class: 'fn-val', 'text-anchor': narrow ? 'end' : 'start' }, gEl, label);
        }
        y += rowH;
      });
      y += GG;
    });
  }

  new ResizeObserver(() => draw()).observe(box);
  return {
    update(f, v, s) { F = f; view = v; sel = s; draw(); },
  };
}
