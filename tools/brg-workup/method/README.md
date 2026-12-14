# BRG weapons workup: method

A repeatable process for sourcing the weapons used at a battle: origin, acquisition, transfer dates and cited evidence of presence at that battle. Start with `PROCESS.md`.

- `templates/BRIEF_TEMPLATE.md`, `templates/agent_prompt.md`: the research brief and per-agent prompt.
- `schema/item.schema.json`: JSON each research agent writes. `examples/example_items.json` is a made-up sample.
- `build_docx.py`: builds the Word document from `<battle>/research/*.json` (`pip install -r requirements.txt`).

Code is MIT (see `LICENSE`); the method text is CC BY 4.0.

Quick start:

    mkdir -p mybattle/research
    # fill templates/BRIEF_TEMPLATE.md, save as mybattle/research/BRIEF.md, run research agents -> 1_*.json ...
    python build_docx.py mybattle "Battle name: weapons inventory" out.docx

Requests: TSM analysts open an issue with the "Weapons workup request" form. Issues and results are public.

How to cite: Taiwan Security Monitor. *BRG Weapons Workup: Method and Tools*. 2026. https://github.com/jonawalb/tsm-strait-layers/tree/main/tools/brg-workup/method.

Output is a research aid, not a record. Check transfer facts against primary documents before a grant submission.
