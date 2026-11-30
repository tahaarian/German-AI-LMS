"""Parse saved dehkhodaedu A1 page text -> backend/app/data/a1_vocab.xlsx (+ .json). Usage: python build_a1.py page.txt"""
import sys, re, json
from pathlib import Path
from openpyxl import Workbook
src = Path(sys.argv[1]).read_text(encoding="utf-8").splitlines()
start = next(i for i, l in enumerate(src) if l.startswith("**سلام و احوالپرسی"))
end = next(i for i, l in enumerate(src) if l.startswith("**میخوای آلمانی"))
ART = re.compile(r"^(der|die|das)\b", re.I)
rows = []
for l in src[start:end]:
    l = l.strip()
    if not l: continue
    if "|" not in l:
        t = l.strip("*").strip()
        if t: rows.append({"type": "header", "word": t})
        continue
    p = [x.strip() for x in l.split("|")]
    if all(x.startswith("**") for x in p):
        continue
    r = {"type": "word", "word": p[0], "article": "", "meaning": "", "pron": "", "example": "", "example_fa": ""}
    if len(p) == 5:   r.update(pron=p[1], meaning=p[2], example=p[3], example_fa=p[4])
    elif len(p) == 4: r.update(article=p[1], meaning=p[2], pron=p[3])
    else:             r.update(meaning=p[1], pron=p[2])
    if not r["article"]:
        a = [m.group(1).lower() for m in (ART.match(x.strip()) for x in p[0].split("/")) if m]
        r["article"] = " / ".join(a) if a and len(p[0].split()) <= 6 else ""
    if r["article"] == "–": r["article"] = ""
    rows.append(r)
cols = ["type", "word", "article", "meaning", "pron", "example", "example_fa"]
out = Path(__file__).resolve().parent.parent / "backend/app/data"
out.mkdir(parents=True, exist_ok=True)
wb = Workbook(); ws = wb.active; ws.title = "A1"; ws.append(cols)
for r in rows: ws.append([r.get(c, "") for c in cols])
wb.save(out / "a1_vocab.xlsx")
(out / "a1_vocab.json").write_text(json.dumps(rows, ensure_ascii=False), encoding="utf-8")
print(len(rows), sum(r["type"] == "header" for r in rows), "headers")
