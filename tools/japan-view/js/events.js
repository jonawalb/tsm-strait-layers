// Numbered list of the events marked on the chart, limited to the current range, with their sources.
import { escapeHtml as esc } from '../../../shared/js/mapkit.js';
import { EVENTS, MONTHS, nice } from './model.js';

const KIND = { ex: 'PLA exercise around Taiwan', jp: 'Japan-China politics', cr: 'China-Russia', pla: 'PLA near Japan or PLA leadership', us: 'U.S.-China' };
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return 'source'; } };

export function renderEventList(root, S) {
  const a = MONTHS[S.a], b = MONTHS[S.b];
  const list = EVENTS.map((e, k) => ({ ...e, k })).filter(e => e.d.slice(0, 7) <= b && e.e.slice(0, 7) >= a);
  const open = root.querySelector('details')?.open ? ' open' : '';
  root.innerHTML = `<details${open}><summary><b>Events marked on the chart</b> <span class="fine">${list.length} in this range</span></summary>
    <ol class="ev-list">${list.map(e => `<li value="${e.k + 1}" class="k-${e.kind}"><span class="num">${nice(e.d)}${e.e !== e.d ? '–' + nice(e.e) : ''}</span>
      <b>${esc(e.label)}</b> <span class="fine">${KIND[e.kind]}</span><br>${esc(e.text)}
      <span class="xlinks">${e.urls.map(u => `<a class="xlink" href="${esc(u)}" target="_blank" rel="noopener">${esc(host(u))}</a>`).join('')}</span></li>`).join('')}</ol></details>`;
}
