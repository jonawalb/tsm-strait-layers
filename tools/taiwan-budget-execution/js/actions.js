// Legislative Yuan actions: dated list of proposals, cuts, freezes, unfreezes, third readings and promulgations.
import { ACTIONS, ATYPE_LABEL, byId, money, fmtD, esc, srcLinks } from './model.js';

export function renderActions(ol, S, onSelect) {
  const list = ACTIONS.filter(a => !S.atype || a.type === S.atype).sort((a, b) => b.d.localeCompare(a.d));
  let lastY = null;
  ol.innerHTML = list.map(a => {
    const y = a.d.slice(0, 4);
    const head = y !== lastY ? `<li class="yr" aria-hidden="true">${y}</li>` : '';
    lastY = y;
    const l = byId[a.line];
    return `${head}<li class="a-${a.type}">
      <span class="d">${fmtD(a.d)}</span>
      <span class="ty">${esc(ATYPE_LABEL[a.type] || a.type)}</span>
      <span class="w">${esc(a.what)}${a.amount != null ? ` <b class="num">${money(a.amount, { cur: S.cur, fy: a.fy || +y })}</b>` : ''}
      ${l ? `<button type="button" class="linkish" data-go="${l.id}">${esc(l.short || l.name)}</button>` : ''} ${srcLinks(a.s)}</span>
    </li>`;
  }).join('') || '<li class="empty">No actions of this type.</li>';
  ol.querySelectorAll('[data-go]').forEach(b => b.onclick = () => onSelect(b.dataset.go, true));
}
