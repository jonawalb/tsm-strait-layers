// Ledger table of budget lines and the detail card in the side panel.
import { LINES, KINDS, STATUSES, STATUS_LABEL, KIND_LABEL, ACTIONS, ATYPE_LABEL, EXEC, FINDINGS, SRC, money, pct, fmtD, esc, srcLinks, execFor, fxFor, host, val } from './model.js';

const BACKLOG = '../arms-backlog/';
const startOf = l => l.sortYear || parseInt(String(l.years || '').slice(0, 4), 10) || 9999;
const amountOf = l => val(l.enacted) ?? val(l.proposed) ?? val(l.ceiling) ?? 0;

export function visibleLines(S) {
  let list = LINES.filter(l => (!S.kind || l.kind === S.kind) && (!S.status || l.status === S.status));
  const ex = l => (execFor(l) || {}).rate ?? -1;
  const cmp = { start: (a, b) => startOf(a) - startOf(b) || amountOf(b) - amountOf(a), amount: (a, b) => amountOf(b) - amountOf(a), exec: (a, b) => ex(b) - ex(a) }[S.sort];
  return list.sort(cmp);
}

export function buildChips(host, items, key, S, onChange, counts) {
  host.innerHTML = `<button type="button" class="chip" data-v="">All</button>` +
    items.filter(it => !counts || counts[it.id]).map(it => `<button type="button" class="chip" data-v="${it.id}">${esc(it.label)}${counts ? ` <b>${counts[it.id]}</b>` : ''}</button>`).join('');
  host.querySelectorAll('button').forEach(b => b.onclick = () => { S[key] = b.dataset.v || null; onChange(); });
}
export function syncChips(host, v) {
  host.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.v || null) === (v || null))));
}

export function renderLedger(tbody, list, S, onSelect) {
  tbody.innerHTML = list.map(l => {
    const ex = execFor(l);
    const y = startOf(l);
    return `<tr data-id="${l.id}" class="k-${l.kind}${l.parent ? ' child' : ''}" aria-selected="${S.sel === l.id}">
      <th scope="row"><button type="button" class="rowbtn">${esc(l.name)}</button> <small lang="zh-Hant">${esc(l.zh || '')}</small></th>
      <td class="yrs">${esc(l.years || '')}<span class="kind">${esc(KIND_LABEL[l.kind] || '')}</span></td>
      <td><span class="st st-${l.status}">${esc(STATUS_LABEL[l.status] || l.status)}</span></td>
      <td class="r num" data-l="Proposed">${l.proposed ? money(l.proposed.v, { cur: S.cur, fy: y }) : l.total ? `<span class="ceil">program ${money(l.total.v, { cur: S.cur, fy: y })}</span>` : (l.ceiling ? `<span class="ceil">ceiling ${money(l.ceiling.v, { cur: S.cur, fy: y })}</span>` : '—')}</td>
      <td class="r num" data-l="Enacted">${l.enacted ? money(l.enacted.v, { cur: S.cur, fy: y }) : l.kind === 'special_act' && l.ceiling && l.status !== 'rejected' ? `<span class="ceil">ceiling ${money(l.ceiling.v, { cur: S.cur, fy: y })}</span>` : (l.status === 'pending' || l.status === 'proposed' ? '<span class="nf">pending</span>' : l.status === 'rejected' ? '<span class="nf">not passed</span>' : '<span class="nf">—</span>')}</td>
      <td class="r num" data-l="Paid in year">${ex ? `${pct(ex.rate)}<small>FY${ex.fy}</small>` : '<span class="nf">—</span>'}</td>
      <td class="srcs">${srcLinks(l.srcs)}</td>
    </tr>`;
  }).join('') || `<tr><td colspan="7" class="empty">No lines match these filters.</td></tr>`;
  tbody.querySelectorAll('tr[data-id]').forEach(tr => {
    tr.querySelector('.rowbtn').onclick = () => onSelect(tr.dataset.id);
    tr.onclick = e => { if (!e.target.closest('a,button')) onSelect(tr.dataset.id); };
  });
}

function fig(label, f, opts) {
  if (!f) return '';
  return `<div><dt>${label}</dt><dd>${money(f.v, opts)}${f.d ? ` <small>${fmtD(f.d)}</small>` : ''} ${srcLinks(f.s)}</dd></div>`;
}

export function renderDetail(box, l, S, onSelect) {
  if (!l) { box.innerHTML = '<p class="fine">Select a budget line in the ledger for its record.</p>'; return; }
  const y = startOf(l), o = { cur: S.cur, fy: y };
  const kids = LINES.filter(k => k.parent === l.id);
  const parent = l.parent ? LINES.find(p => p.id === l.parent) : null;
  const acts = ACTIONS.filter(a => a.line === l.id).sort((a, b) => b.d.localeCompare(a.d));
  const ex = EXEC.filter(r => r.scope === l.execScope && (!l.execFy || r.fy === l.execFy)).sort((a, b) => a.fy - b.fy);
  const fnd = FINDINGS.filter(f => f.line === l.id);
  const tr = (l.tranches || []);
  box.innerHTML = `
    <p class="eyebrow">${esc(KIND_LABEL[l.kind] || '')}${l.years ? ` · ${esc(l.years)}` : ''}</p>
    <h3>${esc(l.name)}</h3>
    ${l.zh ? `<p class="zh" lang="zh-Hant">${esc(l.zh)}</p>` : ''}
    <div class="meta"><span class="st st-${l.status}">${esc(STATUS_LABEL[l.status] || l.status)}</span>${parent ? `<button type="button" class="linkish" data-go="${parent.id}">Part of: ${esc(parent.name)}</button>` : ''}</div>
    ${l.statusNote ? `<p class="status-t"><b>Status, ${fmtD(l.statusAsOf || '')}</b>${esc(l.statusNote)}</p>` : ''}
    <dl class="figs">${fig('Ceiling in law', l.ceiling, o)}${fig('Program total', l.total, o)}${fig('Proposed', l.proposed, o)}${fig('Enacted', l.enacted, o)}</dl>
    ${tr.length ? `<table class="mini"><caption class="fine">Annual tranches</caption><thead><tr><th scope="col">FY</th><th scope="col" class="r">Proposed</th><th scope="col" class="r">Enacted</th><th></th></tr></thead><tbody>
      ${tr.map(t => `<tr><td>${t.fy}</td><td class="r">${t.p != null ? money(t.p, { cur: S.cur, fy: t.fy }) : '<span class="nf">not found</span>'}</td><td class="r">${t.e != null ? money(t.e, { cur: S.cur, fy: t.fy }) : `<span class="nf">${t.pending ? 'pending' : 'not found'}</span>`}</td><td>${srcLinks(t.s)}</td></tr>`).join('')}
    </tbody></table>` : ''}
    ${ex.length ? `<table class="mini"><caption class="fine">Execution (DGBAS final accounts; rates computed by TSM)</caption><thead><tr><th scope="col">FY</th><th scope="col" class="r">Paid</th><th scope="col" class="r">Carried</th><th scope="col" class="r">Paid in yr</th><th></th></tr></thead><tbody>
      ${ex.map(r => `<tr><td>${r.fy}</td><td class="r">${money(r.actual, { cur: S.cur, fy: r.fy })}</td><td class="r">${money(r.carry, { cur: S.cur, fy: r.fy })}</td><td class="r">${pct(r.paid)}</td><td>${srcLinks(r.s)}</td></tr>`).join('')}
    </tbody></table>` : ''}
    ${l.items && l.items.length ? `<p class="eyebrow sm">Named items</p><ul class="items">${l.items.map(it => `<li>${esc(it.name)}${it.v != null ? ` <span class="num">${money(it.v, o)}</span>` : ''}${it.fms ? ` <a class="xlink" href="${BACKLOG}#c=${encodeURIComponent(it.fms)}">U.S. sale in the Arms Sales Backlog →</a>` : ''} ${srcLinks(it.s)}</li>`).join('')}</ul>` : ''}
    ${l.fms && l.fms.length ? `<p class="fms">Funds U.S. Foreign Military Sales: ${l.fms.map(f => `<a class="xlink" href="${BACKLOG}#c=${encodeURIComponent(f.key)}">${esc(f.label)} →</a>`).join(' ')}</p>` : ''}
    ${l.note ? `<p class="blurb">${esc(l.note)}</p>` : ''}
    ${kids.length ? `<p class="eyebrow sm">Budgets under this act</p><ul class="kids">${kids.map(k => `<li><button type="button" class="linkish" data-go="${k.id}">${esc(k.name)}</button> <span class="num">${money(val(k.enacted) ?? val(k.proposed), o)}</span></li>`).join('')}</ul>` : ''}
    ${fnd.length ? `<p class="eyebrow sm">Findings</p><ul class="items">${fnd.map(f => `<li>FY${f.fy}: ${esc(f.text)} ${srcLinks(f.s)}</li>`).join('')}</ul>` : ''}
    ${acts.length ? `<p class="eyebrow sm">Legislative record</p><ol class="tl">${acts.map(a => `<li class="a-${a.type}"><span class="d">${fmtD(a.d)} · ${esc(ATYPE_LABEL[a.type] || a.type)}${a.amount != null ? ` · ${money(a.amount, o)}` : ''}</span>${esc(a.what)} ${srcLinks(a.s)}</li>`).join('')}</ol>` : ''}
    <p class="eyebrow sm">Sources</p>
    <ol class="srcmini">${(l.srcs || []).map(id => SRC[id]).filter(Boolean).map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a> <small>${esc(host(s.url))} · ${s.kind === 'secondary' ? 'press, corroboration' : 'official'} · retrieved ${esc(s.retrieved)}</small></li>`).join('')}</ol>
    ${S.cur === 'usd' ? `<p class="fine">US$ at NT$${fxFor(y).rate} per US$ (${esc(fxFor(y).label)}).</p>` : ''}`;
  box.querySelectorAll('[data-go]').forEach(b => b.onclick = () => onSelect(b.dataset.go));
}
