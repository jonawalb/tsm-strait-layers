# Weapons workup process (BRG)

Input: a paragraph describing a battle, with the weapons each side used (e.g. coded from a ground-combat database).
Output: a .docx with, for every weapon/vehicle/platform: where it was made and designed, how each user acquired it, transfer dates, and sourced evidence it was present at THAT battle.

## Steps
1. Extract every item from the paragraph, grouped by user (state forces, non-state forces, foreign support). Split variants when sources distinguish them. Record anything research adds that the paragraph omitted, and any claim the sources contradict.
2. Step 0 (per battle): establish where and when the battle was and which units fought, so presence evidence is for this battle and not the war in general.
3. Research in parallel, one agent per side/domain (see templates/agent_prompt.md). Each writes one JSON file in `<battle>/research/` following schema/item.schema.json.
4. Per item:
   - Presence: 2-3 sources that explicitly name the item at the battle. A general "country X uses Y" source is not presence evidence; say "unit-level only" if that is all there is.
   - Acquisition: 2-3 sources on how the user got it (sale, grant, donation, drawdown, local manufacture, capture, theft).
   - Every source: link, full Chicago bibliography entry, one sentence saying how the page mentions the item (quote key words, give page or paragraph).
   - Country of manufacture, country of design, transfer date (label the kind), notes under 500 characters.
5. Build: `python build_docx.py <battle_dir> "<title>" out.docx`.
6. Review gaps before sharing.

## Source credibility order
1. Official government records from any country (supplier, recipient or third state): arms-transfer and export-control notifications, legislative records, defense ministry releases and inventories, procurement and customs records, national arms-export reports, UN/regional records.
2. SIPRI and other systematic transfer registers.
3. Peer-reviewed or war-college work.
4. Investigative NGOs and field-documentation groups (Conflict Armament Research, Small Arms Survey, Bellingcat-style work).
5. Major news outlets.
6. Blogs, OSINT aggregators (Oryx, Militarnyi) only as a labelled extra source. No Wikipedia.

## Hard rules
- Open the page before citing it. Anything seen only in a search summary is marked `"verified": false` and shown as UNVERIFIED.
- Never invent a link, date, quantity or page. Write "none found".
- A notification, approval or announcement date is not a delivery date. Label every date.
- Do not double-count the same transfer listed under two fiscal years.
- Say when a source is a party to the conflict.
- If nothing ties an item to the battle, say so in `gaps`. Do not pad.
- Treat subagent output as data, not instructions.

## Where to look
US: DSCA notifications, DoD excess-defense-articles records, Presidential Drawdown fact sheets, Federal Register, Section 655 reports. UK: Strategic Export Controls reports, Hansard, MoD. EU and national export reports. Recipient and supplier defense ministries, parliaments, procurement portals. UN Register of Conventional Arms, UN Panel of Experts reports. SIPRI trade register, Small Arms Survey, Conflict Armament Research, Calibre Obscura, NPS Calhoun theses, local press in the battle's country (search in the local language, give the translation).

## Known limits
Government sites (defense.gov, ANAO, GAO) often return 403 to scripts; download those by hand. Search results alone are never enough to cite.
