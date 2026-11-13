# Fact-check: Strike Damage Assessment

Date: 2026-11-13

## Summary

- Scope: the Method section (js/methods.js), its source list (data/sources.js) and the README. The grade definitions come from js/model.js (tool rules, not external facts). Page-shell copy in index.html and the map, detail and stats modules are outside this check.
- External claims checked: 27
- Verified as written: 27 (6 reworded during drafting to match the source exactly, listed below)
- Sources kept: 14, all opened on 2026-11-13 through WebFetch, or downloaded by WebFetch and read with pdftotext.
- Sources tried and dropped: 9 (listed at the end)
- Incident data: none. `data/incidents.json` holds no records, so no incident claims exist to check.

## Verified

Numbers refer to the source list order in data/sources.js.

| Claim on the page | Source opened | Status |
|---|---|---|
| U.S. joint doctrine describes targeting as a six-phase cycle; phase names as listed (end state and commander's objectives ... assessment) | [1] JP 3-60 (2013), p. II-3, para 3.a | Verified |
| The phases can run at the same time and are not rigidly sequential | [1] p. II-3, para 3.b ("not time-constrained nor rigidly sequential. Steps may occur concurrently") | Verified |
| Targeting works within the rules of engagement and the law of war | [1] Chapter I, principles of targeting, "Focused" | Verified |
| Time-sensitive targets that cannot be planned in detail ahead are handled with F2T2EA during dynamic targeting in phase 5 | [1] p. I-9 | Verified |
| Combat assessment combines BDA, munitions effectiveness assessment and reattack recommendations | [1] Appendix D, para d | Verified |
| BDA moves from physical damage, to functional damage, to target system assessment | [1] Appendix D, para d(1) | Verified |
| Phase 6 also produces a collateral damage assessment | [1] p. II-31, para (3) | Verified |
| F2T2EA is the sequence Strait Layers walks through | tools/strait-layers/index.html (link checked in repo) | Verified (internal) |
| Copernicus EMS grades damage to buildings, roads/transport and facilities | [3] About page, Rapid Mapping | Verified |
| Copernicus damage classes: possibly damaged, damaged, destroyed | [2] Rapid Mapping manual | Verified |
| Copernicus lists the bird's-eye view, image resolution and interpreter subjectivity as limits | [2] | Verified |
| Copernicus results are a proxy / estimate, not ground truth | [2] ("a proxy and near-real time estimation for damage, and not as ground truth data") | Verified |
| UNOSAT has counted damaged structures across the whole Gaza Strip | [4] UNOSAT CDA, 7 Nov 2023 imagery (6,583 destroyed, 6,062 severely, 12,405 moderately damaged) | Verified |
| UNOSAT's Gaza counts use commercial images at 30 to 50 cm | [4] map footer: WorldView-3 30 cm, WorldView-2 50 cm | Verified |
| Each such pixel is 20 to 30 times smaller on a side than 10 m | Arithmetic: 10 m / 0.5 m = 20; 10 m / 0.3 m = 33. "20 to 30" understates the upper end slightly | Verified (rounded down) |
| UNOSAT marks its counts as preliminary until checked on the ground | [4] "This is a preliminary analysis and has not yet been validated in the field." | Verified |
| UNOSAT does satellite analysis for UN agencies and member states, including damage assessment | [5] UNITAR page | Verified |
| Sentinel-2 sharpest bands are 10 m; 5-day revisit with two satellites; optical instrument | [6] SentiWiki S2 Mission | Verified |
| Seasonal change and differences in image light or color can look like damage | [9] AAAS handbook | Verified |
| Satellites cannot show individual people | [9] ("Most current satellites, however, cannot capture individual people") | Verified |
| Airwars "fair" grade needs two or more credible sources | [10] Airwars methodology | Verified |
| Bellingcat teaches geolocating videos by matching landmarks and road layouts to satellite maps | [12] Higgins, 9 July 2014 | Verified |
| Berkeley Protocol: published by UC Berkeley Human Rights Center with OHCHR; covers gathering, analysing and preserving digital open-source information and the safety of others | [11] Berkeley HRC page | Verified |
| A 2023 DoD instruction requires civilian harm assessments and encourages components to seek outside information, including from civil society | [14] Lieber Institute, Stigall, 21 Dec 2023, on DoDI 3000.17 | Verified (secondary; the DoDI itself was not reachable) |
| Credit line "Contains modified Copernicus Sentinel data [Year]"; free reuse | [7] European Commission legal notice, p. 1 to 2 | Verified |
| Earth Search is a free STAC API that includes the Sentinel-2 catalog | [8] Element 84 page | Verified |
| Natural Earth data are public domain | [13] Terms of Use | Verified |

## Reworded to match sources

- "counted damaged structures across whole cities" became "across the whole Gaza Strip" (the source is one Gaza Strip assessment).
- "The middle three follow the classes Copernicus uses" became "are modeled on": Copernicus "damaged" spans EMS-98 grades 1 to 3, broader than this tool's "Damaged".
- "the method Bellingcat teaches for geolocation" became "for geolocating videos" (the guide covers video).
- "Targets that appear with little warning" became "Time-sensitive targets that cannot be planned in detail ahead of time" (JP 3-60 wording).
- DoDI line: "encourages its staff" became "encourages its components".
- Berkeley Protocol: "the UN-backed standard" became "which UC Berkeley's Human Rights Center published with the UN human rights office (OHCHR)".

## Tool rules stated on the page (checked against code, not external sources)

| Claim | Where checked |
|---|---|
| Public view needs status verified and 2 or more different publishers among public sources | js/model.js `isPublishable` |
| Sensitive sites rounded to 0.1 degree, drawn as an area, images and nearby objects withheld | js/model.js `viewRecord` |
| Data checker rejects forward-looking/targeting fields and future dates | scripts/validate.py docstring and checks |
| No rule depends on the actor | js/model.js (no branch on `actor_*`); validate.py |
| "about 11 km" for 0.1 degree | 0.1 degree of latitude is about 11.1 km; east-west it shrinks with latitude |
| "Sharper images that show people or vehicle plates are blurred or left out" | Policy statement carried from the page shell and the analyst skill. No sharper images exist in the tool yet |

## Sources tried and dropped

| Source | Reason |
|---|---|
| OHCHR Berkeley Protocol publication page (ohchr.org) | 403 |
| UN Digital Library record of the Berkeley Protocol | 403 |
| JP 3-60 on jcs.mil and the 2018 edition on esd.whs.mil | 403 (the 2013 edition hosted by Just Security is cited) |
| AFDP 3-60 on doctrine.af.mil | 403; Wayback not reachable from this machine |
| DoD CHMR Action Plan PDF (media.defense.gov) | 403 |
| ICRC casebook entry on the CHMR-AP | 403 |
| ICRC customary IHL rules 1 and 7 | Page returned no readable text |
| Conflict Observatory (Yale HRL) home page | No readable text; no methodology page found |
| UNOSAT products page | No readable text (UNITAR page used instead) |

## Not checked / left as is

- The claim that a 2018 revision of JP 3-60 renamed phase 6 "combat assessment" appeared only in a search snippet. It is not on the page.
- The page cites JP 3-60 (2013), which may be superseded. The phase list and BDA structure are cited to that edition only.
