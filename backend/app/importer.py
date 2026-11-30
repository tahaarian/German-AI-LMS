"""Parse vocabulary files (xlsx / csv / txt incl. Anki plain-text export)."""
import csv, io
from openpyxl import load_workbook

WORD_KEYS = {"word", "german", "de", "wort", "لغت", "کلمه", "front"}
MEANING_KEYS = {"meaning", "translation", "persian", "fa", "معنی", "back"}
EXTRA = {"type": {"type", "kind"}, "article": {"article", "artikel", "آرتیکل"},
         "pron": {"pron", "pronunciation", "تلفظ", "تلفظ فارسی", "تلفظ فارسی"},
         "example": {"example", "sentence", "جمله", "جمله نمونه"},
         "example_fa": {"example_fa", "sentence_fa", "معنی جمله"}}
NOTE_KEYS = {"note", "notes", "یادداشت", "example", "hint"}


def _clean(v) -> str:
    return "" if v is None else str(v).strip()


def _rows_from_table(rows: list[list]) -> list[dict]:
    rows = [[_clean(c) for c in r] for r in rows if any(_clean(c) for c in r)]
    if not rows:
        return []
    head = [c.lower() for c in rows[0]]
    iw = next((i for i, h in enumerate(head) if h in WORD_KEYS), None)
    if iw is not None:
        im = next((i for i, h in enumerate(head) if h in MEANING_KEYS), None)
        inn = next((i for i, h in enumerate(head) if h in NOTE_KEYS), None)
        body = rows[1:]
        ex = {k: next((j for j, h in enumerate(head) if h in v), None) for k, v in EXTRA.items()}
    else:  # headerless: A=word, B=meaning, C=note
        iw, im, inn, body = 0, 1, 2, rows
        ex = {k: None for k in EXTRA}
    get = lambda r, i: r[i] if i is not None and i < len(r) else ""
    out = [{"word": get(r, iw), "meaning": get(r, im), "note": get(r, inn),
            **{k: get(r, j) for k, j in ex.items()}} for r in body]
    for o in out:
        o["type"] = "header" if o["type"].lower() == "header" else "word"
    return [o for o in out if o["word"]]


def parse_file(filename: str, data: bytes) -> list[dict]:
    name = filename.lower()
    if name.endswith((".xlsx", ".xlsm")):
        wb = load_workbook(io.BytesIO(data), read_only=True, data_only=True)
        return _rows_from_table([list(r) for r in wb.worksheets[0].iter_rows(values_only=True)])
    text = data.decode("utf-8-sig", errors="replace")
    lines = [l for l in text.splitlines() if not l.startswith("#")]  # Anki headers start with '#'
    text = "\n".join(lines)
    if name.endswith(".csv"):
        dialect = csv.Sniffer().sniff(text[:2000], delimiters=",;\t") if text.strip() else csv.excel
        return _rows_from_table(list(csv.reader(io.StringIO(text), dialect)))
    # txt: tab-separated (Anki) or ';' / ',' / ' - ' separated, or one word per line
    rows = []
    for l in lines:
        for sep in ("\t", ";", "|"):
            if sep in l:
                rows.append(l.split(sep)); break
        else:
            rows.append([l])
    return _rows_from_table(rows)
