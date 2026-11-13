// Method section: how the images are read, the grade scale, verification, safeguards, a short doctrine explainer,
// imagery credit and the source list. Every external claim cites an entry in data/sources.js (see FACTCHECK.md).
import { GRADES, glyph, esc, safeUrl } from './model.js';
import { SOURCES } from '../data/sources.js';

// Citation keys: a stable fragment of each source URL, so reordering SOURCES does not break the numbering.
const KEYS = {
  jp360: 'Joint_Targeting_20130131',
  cemsDamage: 'detection-methods-damage-assessment',
  cemsAbout: 'mapping.emergency.copernicus.eu/about/',
  unosatGaza: 'UNOSAT_A3_Gaza_Strip',
  unosat: 'united-nations-satellite-centre-UNOSAT',
  s2: 'sentiwiki.copernicus.eu',
  legal: 'Sentinel_Data_Legal_Notice',
  earthSearch: 'element84.com/earth-search',
  aaas: 'aaas.org',
  airwars: 'airwars.org',
  berkeley: 'berkeley-protocol',
  bellingcat: 'bellingcat.com',
  natEarth: 'naturalearthdata.com',
  dodi: 'lieber.westpoint.edu',
};

function srcIndex(key) {
  const frag = KEYS[key];
  const i = SOURCES.findIndex(s => frag && s.url.includes(frag));
  return i < 0 ? null : i + 1;
}
/** Bracketed numeric citations linking to the source list, e.g. [3, 5]. Unknown keys are left out. */
function cite(...keys) {
  const n = keys.map(srcIndex).filter(Boolean);
  if (!n.length) return '';
  return ` <span class="da-m-cite">[${n.map(i => `<a href="#da-m-src-${i}" aria-label="Source ${i}">${i}</a>`).join(', ')}]</span>`;
}

const STYLE = `
.da-m h3 { font-family: var(--display); font-size: 19px; margin: 20px 0 6px; }
.da-m h3:first-of-type { margin-top: 4px; }
.da-m ul, .da-m ol { margin: 0 0 10px; padding-left: 1.2em; max-width: 68ch; }
.da-m li { margin: 0 0 5px; }
.da-m-cite { font-size: 12px; color: var(--muted); white-space: nowrap; }
.da-m-cite a { color: inherit; }
.da-m-grades { width: 100%; border-collapse: collapse; font-size: 13.5px; margin: 4px 0 10px; }
.da-m-grades th, .da-m-grades td { text-align: left; vertical-align: top; padding: 7px 8px; border-top: 1px solid var(--rule); }
.da-m-grades thead th { font-size: 12px; text-transform: uppercase; letter-spacing: .04em; color: var(--muted); border-top: 0; }
.da-m-grades td:first-child { white-space: nowrap; font-weight: 600; }
.da-m-grades .glyph { vertical-align: -2px; margin-right: 6px; }
.da-m-cycle { counter-reset: none; }
.da-m-cycle li::marker { font-family: var(--mono); color: var(--muted); }
.da-m-cycle .da-m-here { font-weight: 600; }
.da-m-note { border-left: 3px solid var(--rule); padding: 4px 0 4px 12px; margin: 0 0 10px; max-width: 68ch; }
.da-m-sources { font-size: 12.5px; color: var(--muted); padding-left: 1.6em; }
.da-m-sources li { margin-bottom: 7px; }
.da-m-sources li:target { background: var(--chip); outline: 2px solid var(--rule); }
.da-m-sources a { overflow-wrap: anywhere; }
`;

function injectStyle() {
  if (document.getElementById('da-m-style')) return;
  const s = document.createElement('style');
  s.id = 'da-m-style';
  s.textContent = STYLE;
  document.head.append(s);
}

const gradeRows = () => GRADES.map(g => `<tr><td>${glyph(g.id)}${esc(g.label)}</td><td>${esc(g.def)}</td><td>${esc(g.change)}</td></tr>`).join('');

const sourceList = () => SOURCES.map((s, i) => {
  const url = safeUrl(s.url);
  const title = url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a>` : esc(s.title);
  return `<li id="da-m-src-${i + 1}">${title}. ${esc(s.publisher)}. Accessed ${esc(s.accessed)}. ${esc(s.note)}</li>`;
}).join('');

export function renderMethods(el) {
  if (!el) return;
  injectStyle();
  el.classList.add('da-m');
  el.innerHTML = `
<h2>Method</h2>

<h3>How the images are read</h3>
<p>For each reported strike, an analyst picks two satellite images of the same place: the last clear one before the reported date and the first clear one after it. The analyst compares the same footprint in both and writes down, in plain words, what changed. Emergency and UN mapping teams do the same work at larger scale. The Copernicus Emergency Management Service grades damage to buildings, roads and facilities after disasters${cite('cemsAbout')}, and UNOSAT has counted damaged structures across the whole Gaza Strip${cite('unosat', 'unosatGaza')}.</p>
<p>This tool uses Sentinel-2, a free European satellite. Its sharpest bands are 10 m per pixel, and with two satellites in orbit it passes over the same place every 5 days${cite('s2')}. UNOSAT's Gaza counts use commercial images at 30 to 50 cm per pixel${cite('unosatGaza')}, so each of their pixels is 20 to 30 times smaller on a side.</p>
<p>Every image here is a view from above. Copernicus lists the bird's-eye view, image resolution and the analyst's own judgment as limits, and says its results are an estimate of damage, not ground truth${cite('cemsDamage')}. At 10 m a house is a few pixels, so interior damage, small craters and vehicles do not show. Cloud, smoke and haze block the sensor, and it cannot see at night. Seasonal change in crops and water, and differences in light or color between two images, can look like damage${cite('aaas')}. UNOSAT marks even its sharp-image counts as preliminary until they are checked on the ground${cite('unosatGaza')}. Absence of visible damage is not absence of damage.</p>

<h3>Grades</h3>
<p>Each site gets one grade from its images. The middle three are modeled on the classes Copernicus uses for emergency mapping (possibly damaged, damaged, destroyed)${cite('cemsDamage')}. Two more cover the cases where the images show nothing or cannot support a call. The same criteria apply whoever acted.</p>
<div class="tablewrap"><table class="da-m-grades"><thead><tr><th scope="col">Grade</th><th scope="col">What the images show</th><th scope="col">What would change it</th></tr></thead><tbody>${gradeRows()}</tbody></table></div>
<p>Confidence (low, medium or high) says how clearly the images support the grade. Cloud, haze, a long gap between the two images or a site only a few pixels wide lowers it.</p>

<h3>Verification</h3>
<p>The public view shows a record only when its status is verified and at least two independent sources, from two different publishers, report a strike at that place and date. Records that are pending, unverified or retracted stay in the internal view. Airwars sets a similar bar for civilian harm claims: its "fair" grade needs two or more credible sources${cite('airwars')}.</p>
<p>Sites are located by matching roads, shorelines and landmarks in the images to maps, the method Bellingcat teaches for geolocating videos${cite('bellingcat')}. The workflow draws on the Berkeley Protocol, which UC Berkeley's Human Rights Center published with the UN human rights office (OHCHR), for gathering, checking and preserving open-source material and for protecting the people it concerns${cite('berkeley')}.</p>

<h3>Safeguards</h3>
<ul>
  <li><b>After the fact only.</b> A record is added after the after image exists and has been checked. There is no live feed and no data on operations under way.</li>
  <li><b>Nothing forward-looking.</b> No planned or predicted strikes, no aim points and no notes on what a site would be worth striking. The data checker rejects fields of that kind and any date in the future.</li>
  <li><b>Sensitive sites as areas.</b> When an exact location could put people at risk, the public view rounds it to 0.1 degree (about 11 km), draws a square and withholds the images and nearby objects.</li>
  <li><b>No people.</b> Sentinel-2 cannot show individual people${cite('aaas')}. Sharper images that show people or vehicle plates are blurred or left out.</li>
  <li><b>Effects, not intent.</b> The images show what changed. They do not show who acted, what they meant to hit, whether a site was civilian or military, or whether a strike was lawful. The reported actor comes from sources, and it is marked verified only when an independent source confirms it.</li>
  <li><b>One standard.</b> Grades, the verification rule and display rules are the same for every country. No rule in the code depends on the actor.</li>
</ul>

<h3>How military targeting works, in brief</h3>
<p>Battle damage assessment is a military term. Knowing where it sits in military practice helps explain what an outside assessment can and cannot say. U.S. joint doctrine describes targeting as a cycle of six phases${cite('jp360')}:</p>
<ol class="da-m-cycle">
  <li>End state and commander's objectives</li>
  <li>Target development and prioritization</li>
  <li>Capabilities analysis</li>
  <li>Commander's decision and force assignment</li>
  <li>Mission planning and force execution</li>
  <li class="da-m-here">Assessment</li>
</ol>
<p>The doctrine says the phases can run at the same time and are not rigidly sequential, and that targeting works within the rules of engagement and the law of war. Time-sensitive targets that cannot be planned in detail ahead of time go through a shorter loop inside phase 5: find, fix, track, target, engage, assess, or F2T2EA, the sequence <a href="../strait-layers/">Strait Layers</a> walks through${cite('jp360')}.</p>
<p>Assessment comes last. Within it, combat assessment combines battle damage assessment, a check on how the weapons performed, and a recommendation on whether to strike again. Battle damage assessment moves from physical damage to one target, to whether the target still works, to the effect on the wider system it belongs to. The phase also produces an assessment of collateral damage${cite('jp360')}.</p>
<p class="da-m-note">This tool does only the first, outside step: physical change visible from space. It has none of the inputs a military assessment uses, such as the intended target, the weapon or mission reports, and it makes no recommendation of any kind. Governments assess harm too. A 2023 U.S. Defense Department instruction requires assessments of civilian harm and encourages its components to seek outside information, including from civil society${cite('dodi')}. An open record of effects is one such outside source.</p>

<h3>Imagery and map credits</h3>
<ul>
  <li>Satellite images: Contains modified Copernicus Sentinel data, with the year of each scene on its record. The European Commission's legal notice allows free reuse and requires this line for modified data${cite('legal')}. Scenes are found through Element 84's Earth Search${cite('earthSearch')}, and each record lists its scene IDs and dates.</li>
  <li>Basemap: <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener noreferrer">Natural Earth</a> 1:50m countries, public domain${cite('natEarth')}.</li>
</ul>

<h3>Sources</h3>
<ol class="da-m-sources">${sourceList()}</ol>
`;
}
