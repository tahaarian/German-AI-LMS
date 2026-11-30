"""Parse saved dehkhodaedu A2 page text -> backend/app/data/a2_vocab.(xlsx|json). Usage: python build_a2.py page.txt"""
import sys, re, json
from pathlib import Path
from openpyxl import Workbook
L = Path(sys.argv[1]).read_text(encoding="utf-8").splitlines()
end = next(i for i, l in enumerate(L) if l.startswith("**چطور آلمانی"))
ART = re.compile(r"^(der|die|das)\b", re.I)
def key(h):
    h = h.strip("* ")
    if "آرتیکل" in h: return "article"
    if "تلفظ" in h: return "pron"
    if "جمع" in h: return "plural"
    if h.startswith("لغت"): return "word"
    if "معنی جمله" in h: return "example_fa"
    if "معنی" in h: return "meaning"
    if "جمله" in h or "مثال" in h: return "example"
    return h
rows, cols = [], None
for l in L[:end]:
    l = l.strip()
    if not l: continue
    if "|" not in l:
        if l.startswith("**") and "لغات آلمانی مربوط" in l or l.startswith("**لغات مربوط"):
            rows.append({"type": "header", "word": l.strip("*").strip()})
        continue
    p = [x.strip() for x in l.split("|")]
    if p[0].startswith("**لغت"):
        # example_fa header duplicates "معنی فارسی": last occurrence of meaning = sentence meaning
        cols = [key(h) for h in p]
        if cols.count("meaning") == 2:
            i = len(cols) - 1 - cols[::-1].index("meaning"); cols[i] = "example_fa"
        continue
    if not cols or len(p) != len(cols): continue
    d = dict(zip(cols, p))
    a = d.get("article", "").replace("Pl.", "").strip()
    if not a:
        m = ART.match(d["word"]); a = m.group(1).lower() if m else ""
    if a in ("–", "—"): a = ""
    plural = d.get("plural", "")
    rows.append({"type": "word", "word": d["word"], "article": a, "meaning": d.get("meaning", ""),
                 "pron": d.get("pron", ""), "example": d.get("example", ""), "example_fa": d.get("example_fa", ""),
                 "note": "" if plural in ("", "–", "—") else "جمع: " + plural})
fields = ["type", "word", "article", "meaning", "pron", "example", "example_fa", "note"]
out = Path(__file__).resolve().parent.parent / "backend/app/data"
wb = Workbook(); ws = wb.active; ws.title = "A2"; ws.append(fields)
for r in rows: ws.append([r.get(c, "") for c in fields])
wb.save(out / "a2_vocab.xlsx")
(out / "a2_vocab.json").write_text(json.dumps(rows, ensure_ascii=False), encoding="utf-8")
print(len(rows), sum(r["type"] == "header" for r in rows))
for r in rows:
    if r["type"] == "header": print(r["word"])
