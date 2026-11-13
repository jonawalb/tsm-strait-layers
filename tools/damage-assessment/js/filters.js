// Filter controls (date range, actor, target category, verification, grade) and region presets.
// Every control writes into the shared state S and calls onChange; app.js does the filtering.
import { GRADES, REGIONS, CATEGORY, VERIFICATION, glyph, esc, uniq } from './model.js';

const opt = (v, label, cur) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(label)}</option>`;

/** Rebuild the filter panel for this data set. `list` is the viewable list before filtering. */
export function buildFilters(box, list, S, onChange) {
  const actors = uniq(list, 'actor_reported');
  const cats = uniq(list, 'target_category');
  const verifs = uniq(list, 'verification');
  // A link may name a value this data set lacks; keep it selectable so the reader sees why nothing shows.
  if (S.actor !== 'all' && !actors.includes(S.actor)) actors.push(S.actor);
  if (S.cat !== 'all' && !cats.includes(S.cat)) cats.push(S.cat);
  if (S.verif !== 'all' && !verifs.includes(S.verif)) verifs.push(S.verif);
  const none = !list.length;
  box.innerHTML = `
    <div class="f-dates">
      <label>From<input type="date" id="f-from" value="${esc(S.from)}"${none ? ' disabled' : ''}></label>
      <label>To<input type="date" id="f-to" value="${esc(S.to)}"${none ? ' disabled' : ''}></label>
    </div>
    <label class="f-sel">Reported actor<select id="f-actor"${none ? ' disabled' : ''}>${opt('all', 'All actors', S.actor)}${actors.map(a => opt(a, a, S.actor)).join('')}</select></label>
    <label class="f-sel">Target category<select id="f-cat"${none ? ' disabled' : ''}>${opt('all', 'All categories', S.cat)}${cats.map(c => opt(c, CATEGORY[c] || c, S.cat)).join('')}</select></label>
    <label class="f-sel">Verification<select id="f-verif"${none ? ' disabled' : ''}>${opt('all', 'Any status', S.verif)}${verifs.map(v => opt(v, VERIFICATION[v] || v, S.verif)).join('')}</select></label>
    <fieldset class="f-grades"><legend>Grade</legend>
      ${GRADES.map(g => `<button type="button" class="gbtn" data-g="${g.id}" aria-pressed="${S.grades.has(g.id)}">${glyph(g.id, 14)}<span>${esc(g.label)}</span></button>`).join('')}
    </fieldset>
    <button type="button" class="btn sm" id="f-reset">Clear filters</button>`;
  const $ = id => box.querySelector('#' + id);
  const bind = (id, key) => $(id).addEventListener('change', e => { S[key] = e.target.value || 'all'; onChange(); });
  $('f-from').addEventListener('change', e => { S.from = e.target.value; onChange(); });
  $('f-to').addEventListener('change', e => { S.to = e.target.value; onChange(); });
  bind('f-actor', 'actor'); bind('f-cat', 'cat'); bind('f-verif', 'verif');
  box.querySelectorAll('.gbtn').forEach(b => b.addEventListener('click', () => {
    const g = b.dataset.g;
    S.grades.has(g) ? S.grades.delete(g) : S.grades.add(g);
    b.setAttribute('aria-pressed', S.grades.has(g));
    onChange();
  }));
  $('f-reset').addEventListener('click', () => {
    Object.assign(S, { from: '', to: '', t: '', actor: 'all', cat: 'all', verif: 'all', grades: new Set(GRADES.map(g => g.id)) });
    buildFilters(box, list, S, onChange);
    onChange();
  });
}

export function buildRegions(box, S, onPick) {
  box.innerHTML = REGIONS.map(r =>
    `<button type="button" class="btn sm" data-r="${r.id}" aria-pressed="${r.id === S.region}">${esc(r.name)}</button>`).join('');
  box.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
    box.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
    onPick(b.dataset.r);
  }));
}

/** True when any filter narrows the list. */
export const isFiltered = S => !!(S.from || S.to || S.t) || S.actor !== 'all' || S.cat !== 'all' || S.verif !== 'all'
  || S.grades.size !== GRADES.length || S.region !== 'world';
