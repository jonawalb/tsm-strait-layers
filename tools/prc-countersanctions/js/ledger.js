// Target ledger, action list, detail cards and CSV rows.
import { escapeHtml as E } from '../../../shared/js/mapkit.js';
import { BODY, CAT, LINK, MEASURE, SEV, KIND, TKIND, fmtD, fmtM, host, evById } from './model.js';

const bodyPill = b => `<span class="pill" style="color:${BODY[b].color}">${BODY[b].short}</span>`;
const linkPill = l => `<span class="pill lk-${l}">${LINK[l].label}</span>`;

export function renderTargets(tbody, rows, selKey, onSelect) {
  if (!rows.length) { tbody.innerHTML = '<tr><td colspan="6" class="fine">No targets match these filters.</td></tr>'; return; }
  tbody.innerHTML = rows.map(t => `
    <tr data-k="${E(t.key)}" class="${t.key === selKey ? 'on' : ''}">
      <th scope="row"><button type="button" class="rowbtn" data-k="${E(t.key)}">${E(t.name)}</button><small>${E(t.zh)}${t.role ? ' · ' + E(t.role) : ''}</small></th>
      <td class="ty">${TKIND[t.kind]}${t.group && t.group !== t.name ? `<small>${E(t.group)}</small>` : ''}</td>
      <td class="n"><b class="num">${t.n}</b></td>
      <td class="bd">${[...t.bodies].map(bodyPill).join('')}</td>
      <td class="ms">${[...t.measures].map(m => E(MEASURE[m])).join('; ')}</td>
      <td class="d">${fmtD(t.first)}${t.n > 1 ? `<small>to ${fmtD(t.last)}</small>` : ''}</td>
    </tr>`).join('');
  tbody.querySelectorAll('.rowbtn').forEach(b => b.onclick = () => onSelect(b.dataset.k));
}

export function renderActions(tbody, rows, sel, onSelect) {
  if (!rows.length) { tbody.innerHTML = '<tr><td colspan="6" class="fine">No actions match these filters.</td></tr>'; return; }
  tbody.innerHTML = rows.map(a => `
    <tr data-id="${a.id}" class="${a.id === sel ? 'on' : ''}">
      <td class="d">${fmtD(a.date)}</td>
      <th scope="row"><button type="button" class="rowbtn" data-id="${a.id}">${E(a.instrument)}</button><small>${bodyPill(a.body)} ${E(CAT[a.cat])}</small></th>
      <td class="n"><b class="num">${a.targets.length}</b>${a.unnamed ? '<small>+ unnamed</small>' : ''}</td>
      <td class="sv"><span class="sevb s${a.sev}">${a.sev}</span> ${E(SEV[a.sev])}</td>
      <td class="lk">${linkPill(a.link)}${a.lag != null ? `<small>${a.lag} days after ${E(a.events.map(id => evById[id].title).join('; '))}</small>` : ''}</td>
      <td class="srcs">${a.src.map(s => `<a href="${s.url}" target="_blank" rel="noopener">${E(host(s.url))}</a>`).join('<br>')}</td>
    </tr>`).join('');
  tbody.querySelectorAll('.rowbtn').forEach(b => b.onclick = () => onSelect(b.dataset.id));
}

function evBlock(e) {
  return `<li><b>${fmtD(e.date)}</b> · ${E(e.title)} <span class="fine">${KIND[e.kind]}${e.m != null ? ', ' + fmtM(e.m) : ''}</span>
    <ul class="items">${e.items.map(i => `<li><a href="${i.src}" target="_blank" rel="noopener">${E(i.name)}</a>${i.m != null ? ` ${fmtM(i.m)}` : ''}${i.from ? ` <span class="fine">(via ${E(i.from)})</span>` : ''}</li>`).join('')}</ul></li>`;
}

export function renderDetail(box, a) {
  if (!a) { box.innerHTML = '<p class="fine">Select a mark on the timeline or scatter, or a row in the ledger, to see the action, its official text and sources.</p>'; return; }
  const names = a.targets.map(t => `<li>${E(t.en)} <span class="fine">${E(t.zh)}${t.role ? ' · ' + E(t.role) : ''}</span></li>`).join('');
  box.innerHTML = `
    <div class="meta">${bodyPill(a.body)}<span class="pill">${E(CAT[a.cat])}</span>${linkPill(a.link)}</div>
    <h3>${E(a.instrument)}</h3>
    <p class="fine mono">${fmtD(a.date)} · Legal basis: ${E(a.basis)}</p>
    <p class="blurb">${E(a.en)} <span class="fine">(TSM summary)</span></p>
    <blockquote lang="zh-Hans">${E(a.quote)}</blockquote>
    ${a.mixed ? `<p class="status-t"><b>Mixed grounds</b>${E(a.mixed)}</p>` : ''}
    ${a.note ? `<p class="status-t"><b>Note</b>${E(a.note)}</p>` : ''}
    ${a.status ? `<p class="status-t warn"><b>Status</b>${E(a.status)}${a.statusSrc ? ` <a href="${a.statusSrc}" target="_blank" rel="noopener">Source</a>` : ''}</p>` : ''}
    <div><p class="eyebrow">Measures · severity ${a.sev} of 5</p><ul class="ml">${a.measures.map(m => `<li>${E(MEASURE[m])}</li>`).join('')}</ul></div>
    <div><p class="eyebrow">Trigger</p><p class="fine">${E(LINK[a.link].long)}</p>
      ${a.events.length ? `<ul class="evl">${a.events.map(id => evBlock(evById[id])).join('')}</ul><p class="fine">Lag from the latest linked event: <b>${a.lag} days</b>.</p>` : ''}</div>
    <details class="tg-list"${a.targets.length <= 6 ? ' open' : ''}><summary>${a.targets.length} named target${a.targets.length === 1 ? '' : 's'}${a.unnamed ? ' plus unnamed' : ''}</summary>
      <ul>${names}${a.unnamed ? `<li class="fine">${E(a.unnamed)}</li>` : ''}</ul></details>
    <div><p class="eyebrow">Official sources</p><ul class="src-l">${a.src.map(s => `<li><a href="${s.url}" target="_blank" rel="noopener">${E(s.label)}</a> <span class="fine">${E(host(s.url))}, retrieved ${s.ret}</span></li>`).join('')}</ul></div>`;
}

export function renderTarget(box, t, onAction) {
  box.innerHTML = `
    <div class="meta"><span class="pill">${TKIND[t.kind]}</span>${[...t.bodies].map(bodyPill).join('')}</div>
    <h3>${E(t.name)}</h3>
    <p class="fine mono">${E(t.zh)}${t.group && t.group !== t.name ? ' · ' + E(t.group) : ''}${t.role ? ' · ' + E(t.role) : ''}</p>
    <p class="money">${t.n}<small>PRC action${t.n > 1 ? 's' : ''} naming this target, ${fmtD(t.first)}${t.n > 1 ? ' to ' + fmtD(t.last) : ''}</small></p>
    <ul class="hist">${t.acts.map(a => `<li><button type="button" class="rowbtn" data-id="${a.id}">${fmtD(a.date)}: ${E(a.instrument)}</button> ${bodyPill(a.body)}<small>${a.measures.map(m => E(MEASURE[m])).join('; ')}</small></li>`).join('')}</ul>
    <p class="fine">Names are matched as printed in the official texts. Subsidiaries listed separately (for example a Lockheed Martin unit and Lockheed Martin Corporation) are separate targets.</p>`;
  box.querySelectorAll('.rowbtn').forEach(b => b.onclick = () => onAction(b.dataset.id));
}

export function csvActions(rows) {
  return [['date', 'issuing_body', 'instrument', 'legal_basis', 'category', 'named_targets', 'target_count', 'measures', 'severity_1to5',
    'trigger_link', 'linked_events', 'linked_us_value_usd_m', 'lag_days', 'official_text_zh', 'tsm_summary_en', 'status', 'sources', 'retrieved'],
  ...rows.map(a => [a.date, BODY[a.body].label, a.instrument, a.basis, CAT[a.cat], a.targets.map(t => t.en).join('; ') + (a.unnamed ? `; ${a.unnamed}` : ''),
    a.targets.length, a.measures.map(m => MEASURE[m]).join('; '), a.sev, LINK[a.link].label,
    a.events.map(id => `${evById[id].date} ${evById[id].title}`).join('; '), a.pkg ?? '', a.lag ?? '', a.quote, a.en, a.status || '',
    a.src.map(s => s.url).join(' | '), a.src[0].ret])];
}

export function csvTargets(rows) {
  return [['target', 'chinese_name', 'type', 'parent_or_affiliation', 'role', 'times_named', 'issuing_bodies', 'measures', 'first', 'last', 'action_dates'],
    ...rows.map(t => [t.name, t.zh, TKIND[t.kind], t.group, t.role, t.n, [...t.bodies].map(b => BODY[b].label).join('; '),
      [...t.measures].map(m => MEASURE[m]).join('; '), t.first, t.last, t.acts.map(a => a.date).join('; ')])];
}
