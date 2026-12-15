// Ledger table and the detail card for one row.
import { escapeHtml } from '../../../shared/js/mapkit.js';
import { PROGRAMS, STAGE_ROW_LABEL, fmtD, fmtM, host } from './model.js';

const TYPE = { primary: 'Official', CRS: 'CRS', press: 'Press' };

function srcLinks(r, short = false) {
  return r.src.map(x => `<a href="${x.url}" target="_blank" rel="noopener" title="${escapeHtml(x.label)}, retrieved ${x.ret}">${short ? escapeHtml(TYPE[x.type] + ': ' + host(x.url)) : escapeHtml(x.label)}</a>`).join(short ? '<br>' : '');
}

export function renderTable(tbody, rows, sel, onSelect) {
  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="fine">No rows match these filters.</td></tr>';
    return;
  }
  tbody.innerHTML = rows.map(r => `
    <tr data-id="${r.id}" class="${r.id === sel ? 'on' : ''}">
      <td class="d" data-l="Date">${fmtD(r.date)}<span class="fy">FY${r.fy}</span></td>
      <td data-l="Stage"><span class="pill st-${r.stage}">${STAGE_ROW_LABEL[r.stage]}</span></td>
      <td data-l="Program"><span class="pdot" style="background:${PROGRAMS[r.prog].color}"></span>${escapeHtml(PROGRAMS[r.prog].label)}</td>
      <th scope="row" data-l="Item"><button type="button" class="rowbtn" data-id="${r.id}">${escapeHtml(r.title)}</button><small>${escapeHtml(r.cite)}</small></th>
      <td class="amt" data-l="Amount"><b class="num">${r.m == null ? 'n/a' : fmtM(r.m)}</b><small>${escapeHtml(r.kind)}</small></td>
      <td class="stt" data-l="Status">${escapeHtml(r.status)}</td>
      <td class="srcs" data-l="Sources">${srcLinks(r, true)}</td>
    </tr>`).join('');
  tbody.querySelectorAll('.rowbtn').forEach(b => b.onclick = () => onSelect(b.dataset.id));
}

export function renderDetail(box, r) {
  if (!r) { box.innerHTML = '<p class="fine">Select a bar, a dot on the timeline or a ledger row to see its record and sources.</p>'; return; }
  box.innerHTML = `
    <div class="meta"><span class="pill st-${r.stage}">${STAGE_ROW_LABEL[r.stage]}</span><span class="pill" style="color:${PROGRAMS[r.prog].color}">${escapeHtml(PROGRAMS[r.prog].long)}</span></div>
    <h3>${escapeHtml(r.title)}</h3>
    <p class="money">${r.m == null ? '<small>No dollar figure</small>' : fmtM(r.m)} <small>${escapeHtml(r.kind)}</small></p>
    <p class="fine mono">${fmtD(r.date)} · FY${r.fy} · ${escapeHtml(r.cite)}</p>
    <p class="blurb">${escapeHtml(r.text)}</p>
    <p class="status-t"><b>Status</b>${escapeHtml(r.status)}</p>
    <div><p class="eyebrow">Sources</p><ul class="src-l">${r.src.map(x => `<li><span class="badge t-${x.type}">${TYPE[x.type]}</span> <a href="${x.url}" target="_blank" rel="noopener">${escapeHtml(x.label)}</a> <span class="fine">retrieved ${x.ret}</span></li>`).join('')}</ul></div>`;
}

/** Rows for CSV export. */
export function csvRows(rows) {
  return [['date', 'fiscal_year', 'stage', 'program', 'item', 'citation', 'amount_usd_millions', 'amount_type', 'status', 'sources', 'retrieved'],
    ...rows.map(r => [r.date, r.fy, STAGE_ROW_LABEL[r.stage], PROGRAMS[r.prog].label, r.title, r.cite, r.m ?? '', r.kind, r.status,
      r.src.map(x => x.url).join(' | '), r.src.map(x => x.ret).join(' | ')])];
}
