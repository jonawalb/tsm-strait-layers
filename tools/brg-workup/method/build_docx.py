"""Build the weapons inventory .docx from research/*.json (v2 format: mention + Chicago per source).
Usage: python build_docx.py <battle_dir> <title> <out.docx>
<battle_dir> holds research/*.json"""
import sys, json, glob, os
from docx import Document
from docx.shared import Pt

bdir, title, out = sys.argv[1:4]
items = []
for f in sorted(glob.glob(os.path.join(bdir, "research", "*.json"))):
    items += json.load(open(f))
order = []
for it in items:
    if it["group"] not in order: order.append(it["group"])

d = Document()
d.styles["Normal"].font.size = Pt(10)
d.add_heading(title, 0)
d.add_paragraph("Each source has its link, a Chicago bibliography entry and one sentence on how it mentions the system. "
                "UNVERIFIED = seen only in a search result, not opened. Transfer dates are labelled as delivery, contract, "
                "notification, handover, donation or capture.")
gaps = [(it["name"], it.get("gaps")) for it in items if it.get("gaps") and it["gaps"].strip().lower() not in ("", "none", "none.")]
if gaps:
    d.add_heading("Gaps", 1)
    for n, g in gaps:
        p = d.add_paragraph(style="List Bullet"); p.add_run(n + ": ").bold = True; p.add_run(g)

def src_block(label, srcs):
    d.add_paragraph().add_run(f"{label} ({len(srcs)} source{'s' if len(srcs) != 1 else ''})").bold = True
    if not srcs:
        d.add_paragraph("None found.", style="List Bullet"); return
    for i, s in enumerate(srcs, 1):
        p = d.add_paragraph(style="List Number")
        tag = f"[{s.get('type','?')}{'' if s.get('verified', True) else ', UNVERIFIED'}] "
        p.add_run(tag).italic = True
        p.add_run(s.get("mention", ""))
        q = d.add_paragraph(); q.paragraph_format.left_indent = Pt(28)
        q.add_run("Chicago: ").bold = True; q.add_run(s.get("chicago", ""))
        r = d.add_paragraph(); r.paragraph_format.left_indent = Pt(28)
        r.add_run("Link: ").bold = True; r.add_run(s.get("url", ""))

for g in order:
    d.add_heading(g, 1)
    for it in [x for x in items if x["group"] == g]:
        d.add_heading(it["name"], 2)
        src_block("Presence at the battle", it.get("presence", []))
        src_block("How acquired", it.get("acquisition", []))
        p = d.add_paragraph(); p.add_run("Made / designed: ").bold = True
        p.add_run(f"{it.get('made','?')} / {it.get('designed','?')}")
        d.add_paragraph().add_run("Transfers").bold = True
        tr = it.get("transfers") or []
        if not tr: d.add_paragraph("None found.", style="List Bullet")
        for t in tr:
            d.add_paragraph(f"{t.get('date','?')} ({t.get('kind','?')}): {t.get('what','')}", style="List Bullet")
        n = it.get("notes", "")
        assert len(n) < 500, (it["name"], len(n))
        p = d.add_paragraph(); p.add_run("Notes: ").bold = True; p.add_run(n)
d.save(out)
print(len(items), "items;", sum(len(i.get("presence", [])) + len(i.get("acquisition", [])) for i in items), "sources")
