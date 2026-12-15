// Fills the data-driven parts of the sources section: scramble release links, reporting breaks, MND end date.
import { escapeHtml as esc } from '../../../shared/js/mapkit.js';
import { SCRAMBLES, BREAKS, MND_AS_OF, nice, relUrl } from './model.js';

const id = u => u.split('/').pop().replace('.pdf', '');
document.getElementById('src-scr').innerHTML = SCRAMBLES.urls.map(u => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(id(u))}</a>`).join(', ');
document.getElementById('breaks').innerHTML = BREAKS.map(b =>
  `<li><b>${b.label}, ${nice(b.d)}: ${esc(b.short)}.</b> ${esc(b.text)} First example: <a href="${relUrl(b.rel)}" target="_blank" rel="noopener">${b.rel}</a>.</li>`).join('') +
  '<li><b>Release lag.</b> The median gap from passage to release is one day in every year; passages over holidays are batched (for example December 27–30, 2025, released January 5, 2026).</li>';
document.getElementById('mnd-asof').textContent = nice(MND_AS_OF);
