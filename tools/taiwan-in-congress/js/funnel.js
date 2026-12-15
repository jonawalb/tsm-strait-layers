// Funnel by Congress: one column per Congress, one bar per stage (count reaching at least that stage).
import { STAGES, YEARS } from './model.js';

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (parent) parent.appendChild(e);
  return e;
};

export function createFunnel(svg, { onPick }) {
  let data = [], active = null;

  function draw() {
    const W = Math.max(340, svg.parentElement.clientWidth);
    const narrow = W < 620;
    const labW = narrow ? 92 : 150, gap = narrow ? 8 : 18, rowH = narrow ? 26 : 30, top = 40;
    const rows = [...STAGES, 'Provisions enacted elsewhere'];
    const H = top + rows.length * rowH + 8;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.replaceChildren();
    const colW = (W - labW - gap * (data.length - 1)) / data.length;
    const max = Math.max(1, ...data.map(d => d.counts[0]));
    const short = narrow ? ['Introduced', 'Committee', 'Passed one', 'Passed both', 'Law/agreed', 'In other law'] : [...STAGES, 'Enacted in another law'];
    rows.forEach((r, i) => {
      const y = top + i * rowH;
      if (i === 5) el('line', { x1: 0, x2: W, y1: y - 2, y2: y - 2, class: 'fn-sep' }, svg);
      const t = el('text', { x: 0, y: y + rowH / 2 + 4, class: 'fn-row' }, svg);
      t.textContent = short[i];
    });
    data.forEach((d, j) => {
      const x0 = labW + j * (colW + gap);
      const h = el('text', { x: x0, y: 16, class: 'fn-c' }, svg); h.textContent = `${d.c}th`;
      const h2 = el('text', { x: x0, y: 31, class: 'fn-y' }, svg); h2.textContent = YEARS[d.c];
      [...d.counts, d.fold].forEach((n, i) => {
        const y = top + i * rowH + 4;
        const w = Math.max(n ? 2 : 0, (colW - 28) * n / max);
        const g = el('g', { class: 'fn-bar' + (i === 5 ? ' fold' : '') + (active && active.c === d.c && active.s === i ? ' on' : ''),
          tabindex: 0, role: 'button', 'data-c': d.c, 'data-s': i,
          'aria-label': `${d.c}th Congress: ${n} ${i === 5 ? 'with provisions enacted in another law' : 'reached ' + STAGES[i].toLowerCase()}. List them.` }, svg);
        el('rect', { x: x0, y, width: colW, height: rowH - 8, class: 'fn-hit' }, g);
        el('rect', { x: x0, y, width: w, height: rowH - 8, rx: 2, class: 'fn-fill s' + i }, g);
        const lbl = el('text', { x: x0 + w + 4, y: y + rowH / 2 + 0, class: 'fn-n' }, g);
        lbl.textContent = n;
        const pick = () => onPick(d.c, i);
        g.addEventListener('click', pick);
        g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
      });
    });
  }
  new ResizeObserver(() => draw()).observe(svg.parentElement);
  return {
    update(d, act) { data = d; active = act; draw(); },
  };
}
