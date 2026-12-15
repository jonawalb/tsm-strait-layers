// "What changed" readout: monthly means of each series in a before window and an after window
// around a chosen month. Partial months are left out of the means.
import { escapeHtml as esc } from '../../../shared/js/mapkit.js';
import { MONTHS, SERIES, EVENTS, monthName, fmtV } from './model.js';

export const LENS = [2, 3, 6, 12];

/** Before = the `len` months ending the month before `brk`; after = `len` months from `brk`. */
export function baWindows(brk, len) {
  return { before: { a: Math.max(0, brk - len), b: brk - 1 }, after: { a: brk, b: Math.min(MONTHS.length - 1, brk + len - 1) } };
}

function mean(arr, w) {
  const xs = [];
  const skipped = [];
  for (let i = w.a; i <= w.b; i++) {
    const d = arr[i];
    if (!d) continue;
    if (d.partial) { skipped.push(monthName(MONTHS[i])); continue; }
    xs.push(d.v);
  }
  return { m: xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null, n: xs.length, skipped };
}

export function renderReadout(root, S, vals, on) {
  const { before, after } = baWindows(S.brk, S.len);
  const wl = w => (w.a > w.b ? 'none' : w.a === w.b ? monthName(MONTHS[w.a]) : `${monthName(MONTHS[w.a])} to ${monthName(MONTHS[w.b])}`);
  const notes = [];
  const rows = SERIES.map(s => {
    const B = mean(vals[s.key], before), A = mean(vals[s.key], after);
    [...B.skipped, ...A.skipped].forEach(x => notes.push(`${s.short}: ${x} is partial and left out`));
    const short = (B.n && B.n < S.len) || (A.n && A.n < S.len);
    let chg = '', dir = '';
    if (B.m != null && A.m != null) {
      const d = A.m - B.m;
      dir = Math.abs(d) < 1e-9 ? 'flat' : d > 0 ? 'up' : 'down';
      chg = B.m > 0 ? `${d > 0 ? '+' : ''}${Math.round(d / B.m * 100)}%` : (d ? 'from 0' : '0%');
    }
    const max = Math.max(B.m || 0, A.m || 0) || 1;
    return `<tr><th scope="row"><i class="sw" style="--sc:${s.color}"></i>${esc(s.short)}<small>${esc(s.unit)}</small></th>
      <td class="num">${B.m == null ? '<span class="fine">no data</span>' : fmtV(B.m, s.key)}<span class="mb"><i class="b" style="width:${((B.m || 0) / max * 100).toFixed(0)}%"></i></span></td>
      <td class="num">${A.m == null ? '<span class="fine">no data</span>' : fmtV(A.m, s.key)}<span class="mb"><i class="a" style="width:${((A.m || 0) / max * 100).toFixed(0)}%"></i></span></td>
      <td class="num chg ${dir}">${chg || '–'}${short ? '<sup title="fewer months with data than the window">*</sup>' : ''}</td></tr>`;
  }).join('');
  // Other marked events inside either window (the split month itself is excluded).
  const D = d => { const [y, m, dd] = d.split('-'); return `${+dd} ${monthName(y + '-' + m).slice(0, 3)} ${y}`; };
  const inside = w => EVENTS.map((e, k) => ({ ...e, k })).filter(e => { const i = MONTHS.indexOf(e.d.slice(0, 7)); return i >= w.a && i <= w.b && i !== S.brk; });
  const evNote = [['before', inside(before)], ['after', inside(after)]].filter(([, l]) => l.length).map(([k, l]) =>
    `The ${k} window also contains ${l.length > 1 ? 'events' : 'event'} ${l.map(e => `${e.k + 1} (${D(e.d)}, ${esc(e.label)})`).join(', ')}.`).join(' ');
  const opts = MONTHS.map((ym, i) => i === 0 ? '' : `<option value="${i}" ${i === S.brk ? 'selected' : ''}>${monthName(ym, true)}</option>`).join('');
  root.innerHTML = `<p class="eyebrow">What changed</p>
    <div class="ro-ctl">
      <label class="ro-sel">Split at <select id="ro-brk">${opts}</select></label>
      <span class="span" role="group" aria-label="Months on each side">${LENS.map(n => `<button type="button" class="btn sm" data-len="${n}" aria-pressed="${S.len === n}">${n} mo</button>`).join('')}</span>
    </div>
    <p class="fine ro-win"><span class="k-b"></span>Before: ${wl(before)}<br><span class="k-a"></span>After: ${wl(after)}</p>
    <table class="ro"><thead><tr><th scope="col">Monthly mean</th><th scope="col">Before</th><th scope="col">After</th><th scope="col">Change</th></tr></thead><tbody>${rows}</tbody></table>
    ${evNote ? `<p class="fine ro-ev">${evNote}</p>` : ''}
    <p class="fine">JSO counts follow the strait and ship-type filters. ${notes.length ? esc(notes.join('; ')) + '.' : ''} * Fewer months with data than the window. A change in a monthly mean shows when something moved, not why.</p>`;
  root.querySelector('#ro-brk').onchange = e => on.brk(Number(e.target.value));
  root.querySelectorAll('[data-len]').forEach(b => b.onclick = () => on.len(Number(b.dataset.len)));
}
