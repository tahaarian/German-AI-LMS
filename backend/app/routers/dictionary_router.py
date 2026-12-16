from fastapi import APIRouter
import httpx
import re
from html import unescape

router = APIRouter(prefix="/api/dictionaries", tags=["dictionaries"])

BIAMOOZ_API = "https://dic.b-amooz.com"


@router.get("/suggest")
async def suggest_words(term: str):
    """جستجوی تخمین‌های لغت (search suggestions)"""
    if not term or len(term.strip()) < 1:
        return []
    
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.get(
                f"{BIAMOOZ_API}/de/dictionary/suggest",
                params={"term": term.lower()},
                headers={
                    "accept": "application/json, text/javascript, */*; q=0.01",
                    "accept-language": "en,fa;q=0.9,en-US;q=0.8",
                    "x-requested-with": "XMLHttpRequest",
                    "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
                }
            )
            if resp.status_code == 200:
                data = resp.json()
                return data if isinstance(data, list) else []
    except Exception as e:
        print(f"suggest error: {e}")
    
    return []


@router.get("/word")
async def get_word(word: str):
    """دریافت تفصیل یک لغت (word details page)"""
    if not word or len(word.strip()) < 1:
        return {"notfound": True, "word": word}
    
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.get(
                f"{BIAMOOZ_API}/de/dictionary/w",
                params={"word": word.lower()},
                headers={
                    "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                    "accept-language": "en,fa;q=0.9,en-US;q=0.8",
                    "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
                    "referer": f"{BIAMOOZ_API}/de/dictionary"
                },
                follow_redirects=True
            )
            
            if resp.status_code != 200:
                return {"notfound": True, "word": word}
            
            html = resp.text
            
            # استخراج بخش‌های مهم از HTML
            pronunciation = extract_pronunciation(html)
            entries = extract_entries(html)
            examples = extract_examples(html)
            notes = extract_notes(html)
            
            return {
                "notfound": False,
                "word": word,
                "pronunciation": pronunciation,
                "entries": entries,
                "examples": examples,
                "notes": notes
            }
    except Exception as e:
        print(f"word error: {e}")
        return {"notfound": True, "word": word}


def extract_pronunciation(html: str) -> str:
    """استخراج نطق (pronunciation) از HTML"""
    try:
        # نطق معمولاً در span با class text-muted به صورت /.../ است
        match = re.search(
            r'<span[^>]*class="[^"]*text-muted[^"]*"[^>]*>\s*(/[^/]+/)\s*</span>',
            html,
            re.IGNORECASE | re.DOTALL
        )
        if match:
            return unescape(match.group(1).strip())
    except Exception as e:
        print(f"extract_pronunciation error: {e}")
    return ""


def extract_entries(html: str) -> list:
    """استخراج تعریف‌های مختلف (meaning entries) از HTML"""
    entries = []
    try:
        # الگو: <h2 class="mdc-typography--headline6">
        #         <span class="..translation-index...">1</span>
        #         <strong> معنی </strong>
        #         <small> [نوع] </small>
        #       </h2>
        pattern = r'<h2[^>]*class="[^"]*mdc-typography--headline6[^>]*>\s*<span[^>]*class="[^"]*translation-index[^"]*"[^>]*>[^<]*</span>\s*<strong>([^<]+?)</strong>(?:\s*<small>\s*\[([^\]]+?)\][^<]*</small>)?'
        
        matches = re.finditer(pattern, html, re.IGNORECASE | re.DOTALL)
        for match in matches:
            meaning = unescape(match.group(1).strip())
            pos = unescape(match.group(2).strip()) if match.group(2) else ""
            if meaning:  # تنها اگر معنی خالی نباشد
                entries.append({
                    "meaning": meaning,
                    "pos": pos
                })
    except Exception as e:
        print(f"extract_entries error: {e}")
    
    return entries if entries else [{"meaning": "", "pos": ""}]


def extract_examples(html: str) -> list:
    """استخراج مثال‌ها (جملات نمونه) از HTML"""
    examples = []
    try:
        # استخراج جملات آلمانی از <div class="col-12 example-box">
        de_pattern = r'<div[^>]*class="col-12 example-box"[^>]*>\s*<span[^>]*class="m-0">[^<]*?([\d\.-]*)\s*([^<]+?)\s*(?:</span>|<span[^>]*class="tts-readable)'
        
        # استخراج ترجمه‌های فارسی
        fa_pattern = r'<span[^>]*class="m-0 translation-example-box"[^>]*>\s*([\d\.]*)\s*([^<]+?)</span>'
        
        de_matches = re.findall(de_pattern, html, re.IGNORECASE | re.DOTALL)
        fa_matches = re.findall(fa_pattern, html, re.IGNORECASE | re.DOTALL)
        
        # ترکیب جملات آلمانی و ترجمه‌های فارسی
        for i in range(min(len(de_matches), len(fa_matches), 5)):
            # اگر match یک tuple باشد (چند گروپ)، دومی را بگیر
            de_text = de_matches[i][1].strip() if isinstance(de_matches[i], tuple) and len(de_matches[i]) > 1 else str(de_matches[i]).strip()
            fa_text = fa_matches[i][1].strip() if isinstance(fa_matches[i], tuple) and len(fa_matches[i]) > 1 else str(fa_matches[i]).strip()
            
            # پاکیزی
            de_text = unescape(de_text)
            fa_text = unescape(fa_text)
            de_text = re.sub(r'<[^>]+>', '', de_text)
            fa_text = re.sub(r'<[^>]+>', '', fa_text)
            de_text = re.sub(r'\s+', ' ', de_text).strip()
            fa_text = re.sub(r'\s+', ' ', fa_text).strip()
            
            # فقط اگر هر دو متن معتبر باشند
            if de_text and fa_text and len(de_text) > 2 and len(fa_text) > 2:
                examples.append({
                    "de": de_text[:250],
                    "fa": fa_text[:250]
                })
    except Exception as e:
        print(f"extract_examples error: {e}")
    
    return examples


def extract_notes(html: str) -> str:
    """استخراج توضیحات دستوری (grammatical notes) از HTML"""
    try:
        # توضیحات در div.desc با class rtl
        pattern = r'<div[^>]*class="desc[^"]*"[^>]*>[^<]*(?:<h6[^>]*>[^<]*</h6>)?\s*<span[^>]*class="[^"]*text-justify[^"]*"[^>]*>([^<]+(?:<br\s*/?>[^<]*)*)</span>'
        match = re.search(pattern, html, re.IGNORECASE | re.DOTALL)
        if match:
            text = unescape(match.group(1).strip())
            # جایگزینی <br/> و <br> با جدا کننده
            text = re.sub(r'<br\s*/?>', ' | ', text)
            text = re.sub(r'<[^>]+>', '', text)
            text = re.sub(r'\s+', ' ', text).strip()
            if text and len(text) > 2:
                return text[:600]
    except Exception as e:
        print(f"extract_notes error: {e}")
    
    return ""
