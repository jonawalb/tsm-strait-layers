// Ledger rows, bill record, sponsors, votes and enacted-law provisions.
import { esc, fmtD, activeCos, bipartisan, memberName, MEMBERS, TAG_LABEL, PARTY, STAGES, YEARS, LAWS, byId,
  sourcesOf, versions, leaders, bipartisanByCongress, BILLS } from './model.js';

const ext = (href, txt) => `<a href="${esc(href)}" target="_blank" rel="noopener">${txt}<span class="sr"> (opens in a new tab)</span> ↗</a>`;
const pdot = p => `<i class="pd p-${esc(p)}" aria-hidden="true"></i>`;
const who = (id, p, s) => `${esc(memberName(id))} <span class="muted">(${esc(p)}-${esc(s)})</span>`;

/** Five-step track. */
function track(b, big = false) {
  const steps = b.kind === 'simple' ? ['Introduced', 'Committee', '', '', 'Agreed to'] : ['Introduced', 'Committee', 'One chamber', 'Both', b.kind === 'concurrent' ? 'Agreed to' : 'Law'];
  return `<span class="trk${big ? ' big' : ''}" aria-hidden="true">${steps.map((s, i) => `<i class="${i <= b.stage ? 'on' : ''}${!s ? ' skip' : ''}${i === 4 && b.stage === 4 ? ' end' : ''}"></i>`).join('')}${b.fold.length && b.stage < 4 ? '<i class="fold" title="Provisions enacted in another law"></i>' : ''}</span>`;
}

export function rowHTML(b, sel) {
  const n = activeCos(b).length;
  return `<div role="listitem" class="lg-row${b.id === sel ? ' sel' : ''}" data-id="${esc(b.id)}">
    <button type="button" class="lg-btn" data-id="${esc(b.id)}" aria-pressed="${b.id === sel}">
      <span class="lg-id"><b>${esc(b.label)}</b><small>${b.c}th · ${esc(fmtD(b.intro))}</small></span>
      <span class="lg-t">${esc(b.title)}${b.tier !== 'focus' ? ` <span class="pill">${b.tier === 'package' ? 'package' : 'CRS subject'}</span>` : ''}</span>
      <span class="lg-sp">${b.sp ? `${pdot(b.sp[1])}${esc(memberName(b.sp[0]))} <span class="muted">${esc(b.sp[1])}-${esc(b.sp[2])}</span>` : ''}<small>${n} cosponsor${n === 1 ? '' : 's'}${bipartisan(b) ? ' · bipartisan' : ''}</small></span>
      <span class="lg-st">${track(b)}<small>${esc(b.status)}${b.fold.length && b.stage < 4 ? ' · provisions enacted' : ''}</small></span>
    </button>
  </div>`;
}

export function renderDetail(host, b, { onMember, onOpen }) {
  if (!b) { host.innerHTML = '<p class="fine">No bill matches these filters.</p>'; return; }
  const cos = activeCos(b);
  const wd = b.cos.filter(c => c[4]);
  const cnt = p => cos.filter(c => c[1] === p).length;
  const orig = cos.filter(c => c[3]).length;
  const dates = [['Introduced', b.intro], ['Committee action', b.dates.committee], ['Passed House', b.dates.house], ['Passed Senate', b.dates.senate],
    ['Vetoed', b.dates.vetoed], [b.kind === 'bill' ? 'Became law' : '', b.dates.law]].filter(d => d[0] && d[1]);
  if (b.kind !== 'bill') dates.forEach(d => { if (/^Passed/.test(d[0])) d[0] = 'Agreed to in ' + d[0].slice(7); });
  const fold = b.fold.map(f => {
    const how = { text: `Text of ${f.secs.length} section${f.secs.length === 1 ? '' : 's'} (latest version: ${esc(f.version || '')}) matches`, 'crs-contained': 'CRS: text contained in', 'crs-identical': 'CRS: identical bill enacted as' }[f.how];
    return `<li><b>${how} Public Law ${esc(f.law)}</b>${f.vehicle ? `, ${ext(f.vurl, esc(f.vehicle))}${f.vtitle ? ` <span class="muted">${esc(f.vtitle.slice(0, 90))}${f.vtitle.length > 90 ? '...' : ''}</span>` : ''}` : ''}${f.enacted ? `, enacted ${esc(fmtD(f.enacted))}` : ''}.
      ${f.short && f.short.length ? `<p class="muted">Inside the subtitle that opens with short title ${f.short.map(x => `§${esc(x)}`).join(', ')}${f.secs.length > 1 ? ` (subtitle range §§${esc(f.short[0])}–${esc(f.secs.map(s => s[0]).sort((a, b) => parseInt(b) - parseInt(a))[0])})` : ''}</p>` : ''}
      ${f.secs.length ? `<ul class="secs">${f.secs.map(s => `<li><span class="num">§ ${esc(s[0])}</span> ${esc(s[1])} <span class="muted num">${Math.round(s[2] * 100)}% same wording${s[2] < 0.75 ? ', heavily revised' : ''}</span></li>`).join('')}</ul>` : ''}</li>`;
  }).join('');
  const vs = versions(b);
  host.innerHTML = `
    <p class="eyebrow">${esc(b.label)} · ${b.c}th Congress · ${b.ch === 'H' ? 'House' : 'Senate'}</p>
    <h2 class="d-title">${esc(b.title)}</h2>
    ${b.official ? `<p class="fine d-off">${esc(b.official)}</p>` : ''}
    <p class="xlinks">${ext(b.url, 'congress.gov record')}${ext(b.url + '/text', 'Text')}${ext(b.url + '/all-actions', 'All actions')}</p>
    ${b.tier !== 'focus' ? `<p class="fine note">${b.tier === 'package' ? (b.pkgNote || 'Package: Taiwan appears only in the title of a part of this bill' + (b.portion.length ? ` (${b.portion.map(esc).join('; ')})` : '') + '.') : 'In the ledger because CRS indexed it under the subject "Taiwan"; no title names Taiwan.'}</p>` : ''}
    <div class="d-status">${track(b, true)}<b>${esc(b.status)}</b></div>
    <dl class="readout">${dates.map(d => `<dt>${esc(d[0])}</dt><dd>${esc(fmtD(d[1]))}</dd>`).join('')}${b.pl ? `<dt>Public law</dt><dd>${esc(b.pl)}</dd>` : ''}</dl>
    ${fold ? `<div><p class="eyebrow">Provisions enacted elsewhere</p><ul class="fold-l">${fold}</ul></div>` : ''}
    <div><p class="eyebrow">Sponsor</p>
      <p>${b.sp ? `${pdot(b.sp[1])}<button type="button" class="linkish" data-mem="${esc(b.sp[0])}">${who(b.sp[0], b.sp[1], b.sp[2])}</button>` : '—'}</p>
      <p class="fine">${cos.length} cosponsor${cos.length === 1 ? '' : 's'}${cos.length ? `: ${cnt('D')} D, ${cnt('R')} R${cnt('I') ? `, ${cnt('I')} I` : ''}; ${orig} original` : ''}${wd.length ? `; ${wd.length} withdrew` : ''}. ${bipartisan(b) ? 'Bipartisan.' : 'Single-party.'}</p>
      ${cos.length ? `<details class="cos"><summary>All cosponsors</summary><ul>${cos.map(c => `<li>${pdot(c[1])}<button type="button" class="linkish" data-mem="${esc(c[0])}">${who(c[0], c[1], c[2])}</button>${c[3] ? ' <small class="muted">original</small>' : ''}</li>`).join('')}</ul></details>` : ''}
    </div>
    ${b.cmte.length ? `<div><p class="eyebrow">Committees</p><p class="fine">${b.cmte.map(esc).join('; ')}</p></div>` : ''}
    <div><p class="eyebrow">Topics</p><p class="fine">${b.tags.length ? b.tags.map(t => `<span class="pill">${esc(TAG_LABEL[t])}</span> <span class="muted">"${esc(b.tagWhy[t])}"</span>`).join(' ') : 'No topic rule matched.'}</p></div>
    ${b.summary ? `<div><p class="eyebrow">CRS summary <small class="muted">(${esc(b.sumVer)})</small></p><p class="fine sum">${esc(b.summary)}</p></div>` : '<p class="fine">No CRS summary published yet.</p>'}
    ${b.votes.length || b.cvotes.length ? `<div><p class="eyebrow">Recorded votes</p><ul class="fine plain">${b.votes.map(v => `<li>${esc(v.chamber)} roll call ${v.roll}, ${esc(fmtD(v.date))}: ${v.totals ? `${v.totals.yea}–${v.totals.nay}` : ''} ${ext(v.url, 'record')}</li>`).join('')}${b.cvotes.map(v => `<li>Committee, ${esc(fmtD(v.date))}: ${v.yea}–${v.nay}</li>`).join('')}</ul></div>` : ''}
    <div><p class="eyebrow">Latest actions</p><ol class="acts">${b.acts.slice(0, 6).map(a => `<li><span class="num">${esc(a[0])}</span> ${esc(a[1])}</li>`).join('')}</ol>
      ${b.nacts > 6 ? `<details><summary>${b.nacts - 6} earlier actions</summary><ol class="acts">${b.acts.slice(6).map(a => `<li><span class="num">${esc(a[0])}</span> ${esc(a[1])}</li>`).join('')}</ol>${b.nacts > 40 ? `<p class="fine">${ext(b.url + '/all-actions', 'All actions on congress.gov')}</p>` : ''}</details>` : ''}</div>
    ${vs.length ? `<div><p class="eyebrow">Other versions (same short title)</p><ul class="fine plain">${vs.map(v => `<li><button type="button" class="linkish" data-open="${esc(v.id)}">${esc(v.label)}</button> ${v.c}th · ${esc(v.status)}</li>`).join('')}</ul></div>` : ''}`;
  host.querySelectorAll('[data-mem]').forEach(x => x.onclick = () => onMember(x.dataset.mem));
  host.querySelectorAll('[data-open]').forEach(x => x.onclick = () => onOpen(x.dataset.open));
}

export function renderSponsors(S, { onMember }) {
  const L = leaders(S);
  const bars = (list, host) => {
    const max = Math.max(1, ...list.map(r => r.n));
    host.innerHTML = list.map(r => `<li><button type="button" class="bar-b" data-mem="${esc(r.id)}" aria-pressed="${S.mem === r.id}">
      <span class="bar-l">${esc(MEMBERS[r.id]?.r || '')} ${esc(memberName(r.id))} <span class="muted">${esc(r.party)}-${esc(r.state)}</span></span>
      <span class="bar-t"><i class="p-${esc(r.party)}" style="width:${(100 * r.n / max).toFixed(1)}%"></i></span><span class="bar-n num">${r.n}</span></button></li>`).join('');
    host.querySelectorAll('[data-mem]').forEach(x => x.onclick = () => onMember(x.dataset.mem));
  };
  bars(L.sp, document.getElementById('sp-top'));
  bars(L.co, document.getElementById('co-top'));
  document.getElementById('sp-sub').textContent = `${L.nBills} bills and resolutions${S.c.size ? ' in the selected Congresses' : ''}; ${L.nSp} different sponsors and ${L.nCo} different cosponsors. Select a member to list their bills.`;
  const B = bipartisanByCongress(S);
  document.getElementById('bip').innerHTML = B.map(r => `<div class="bip-r"><span class="bip-c">${r.c}th <small class="muted">${YEARS[r.c]}</small></span>
    <span class="bip-t" title="${r.bip} of ${r.n}"><i style="width:${r.n ? (100 * r.bip / r.n).toFixed(1) : 0}%"></i></span>
    <span class="bip-n num">${r.n ? Math.round(100 * r.bip / r.n) : 0}%</span>
    <span class="bip-s fine">${r.bip} of ${r.n} have a Democrat and a Republican among sponsor and cosponsors. Sponsors: <span class="p-D-t">${r.D} D</span>, <span class="p-R-t">${r.R} R</span>${r.I ? `, ${r.I} I` : ''}.</span></div>`).join('');
}

export function renderVotes(S, { onOpen }) {
  const B = BILLS.filter(b => (b.tier === 'focus' || (b.tier === 'package' && S.pkg) || (b.tier === 'tagged' && S.tagd)) && (b.votes.length || b.cvotes.length));
  const rows = [];
  for (const b of B) {
    for (const v of b.votes) rows.push({ b, v, d: v.date });
    for (const v of b.cvotes) rows.push({ b, c: v, d: v.date });
  }
  rows.sort((a, b) => b.d.localeCompare(a.d));
  const host = document.getElementById('votes');
  host.innerHTML = rows.map(({ b, v, c }) => {
    if (c) return `<div class="vote cv"><p class="v-h"><button type="button" class="linkish" data-open="${esc(b.id)}">${esc(b.label)}</button> <span class="muted">${esc(fmtD(c.date))} · committee</span></p>
      <p class="fine">${esc(b.title)}</p><p class="fine">${esc(c.text)}</p></div>`;
    const P = v.party || {};
    const tot = v.totals ? v.totals.yea + v.totals.nay + v.totals.nv + (v.totals.present || 0) : 0;
    const seg = (p, k) => P[p] && P[p][k] ? `<i class="p-${p}${k === 'nay' ? ' nay' : ''}" style="width:${(100 * P[p][k] / tot).toFixed(2)}%" title="${PARTY[p]}: ${P[p][k]} ${k}"></i>` : '';
    return `<div class="vote"><p class="v-h"><button type="button" class="linkish" data-open="${esc(b.id)}">${esc(b.label)}</button> <span class="muted">${esc(fmtD(v.date))} · ${esc(v.chamber)} roll call ${v.roll}</span>
      ${v.totals ? `<b class="v-t num">${v.totals.yea}–${v.totals.nay}</b>` : ''}</p>
      <p class="fine">${esc(b.title)}</p>
      ${v.totals ? `<div class="v-bar" role="img" aria-label="Yeas ${v.totals.yea}, nays ${v.totals.nay}, not voting ${v.totals.nv}">${seg('D', 'yea')}${seg('I', 'yea')}${seg('R', 'yea')}<b class="v-mid"></b>${seg('D', 'nay')}${seg('I', 'nay')}${seg('R', 'nay')}</div>
      <p class="fine num">Yea: ${['D', 'R', 'I'].filter(p => P[p]).map(p => `${p} ${P[p].yea}`).join(', ')} · Nay: ${['D', 'R', 'I'].filter(p => P[p]).map(p => `${p} ${P[p].nay}`).join(', ')} · Not voting ${v.totals.nv}</p>` : ''}
      <p class="fine">${esc(v.question || v.action)}${v.result ? `: ${esc(v.result)}` : ''}. ${ext(v.url, 'Official record')}</p>
      ${v.nays && v.nays.length && v.nays.length <= 12 ? `<p class="fine">Voted nay: ${v.nays.map(esc).join(', ')}.</p>` : ''}</div>`;
  }).join('') || '<p class="fine">No recorded votes on bills in this scope.</p>';
  host.querySelectorAll('[data-open]').forEach(x => x.onclick = () => onOpen(x.dataset.open));
}

export function renderLaws(aboutOnly, { onOpen }) {
  const host = document.getElementById('lawlist');
  const L = LAWS.map(l => ({ ...l, show: l.prov.filter(p => !aboutOnly || p.about) })).filter(l => l.show.length).sort((a, b) => b.enacted.localeCompare(a.enacted));
  const nAbout = LAWS.reduce((n, l) => n + l.prov.filter(p => p.about).length, 0);
  const nAll = LAWS.reduce((n, l) => n + l.prov.length, 0);
  document.getElementById('laws-sub').textContent = `${aboutOnly ? nAbout : nAll} provisions in ${L.length} public laws enacted ${L.length ? `from ${fmtD(L[L.length - 1].enacted)} to ${fmtD(L[0].enacted)}` : ''}. ${aboutOnly ? 'Showing sections whose heading, or an enclosing title or subtitle, names Taiwan.' : 'Including sections that only mention Taiwan.'} Read from the enrolled text of every public law since 2019.`;
  host.innerHTML = L.map((l, i) => {
    const src = sourcesOf(l.law).filter(b => b.tier === 'focus');
    const self = BILLS.find(b => b.pl === l.law);
    const loc = p => [p.div, p.title, p.sub].filter(Boolean).map(x => x.replace(/^(Div\.|Title|Subtitle) ([A-Z]+): /, (m, a, b) => `${a} ${b}: `)).map(x => x.length > 60 ? x.slice(0, 58) + '…' : x).join(' › ');
    return `<details class="law"${i < 2 ? ' open' : ''}>
      <summary><span class="law-pl num">P.L. ${esc(l.law)}</span><span class="law-t">${esc(l.title)}</span><span class="law-n fine">${esc(fmtD(l.enacted))} · ${l.show.length} provision${l.show.length === 1 ? '' : 's'}</span></summary>
      <p class="fine xlinks">${ext(l.url, esc(l.label) + ' on congress.gov')}${ext(l.text, 'Enrolled text (GovInfo)')}</p>
      ${self && self.tier === 'focus' ? `<p class="fine">A standalone Taiwan bill: <button type="button" class="linkish" data-open="${esc(self.id)}">${esc(self.label)}</button>.</p>` : ''}
      ${src.length ? `<p class="fine">Matching text from earlier Taiwan bills: ${src.map(b => `<button type="button" class="linkish" data-open="${esc(b.id)}">${esc(b.label)}</button> <span class="muted">(${b.c}th)</span>`).join(', ')}.</p>` : ''}
      <div class="tablewrap"><table><thead><tr><th scope="col">Section</th><th scope="col">Heading and extract</th></tr></thead><tbody>
      ${l.show.map(p => `<tr><td class="num">${p.sec ? '§ ' + esc(p.sec) : '—'}${p.about ? '' : '<br><span class="pill">mention</span>'}</td>
        <td><b>${esc(p.h)}</b>${loc(p) ? `<br><small class="muted">${esc(loc(p))}</small>` : ''}<br><span class="snip">${esc(p.snip)}</span></td></tr>`).join('')}
      </tbody></table></div></details>`;
  }).join('');
  host.querySelectorAll('[data-open]').forEach(x => x.onclick = () => onOpen(x.dataset.open));
}

export { STAGES, byId };
