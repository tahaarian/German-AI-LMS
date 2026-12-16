# راهنمای ساخت دیکشنری آلمانی

**روش A**: دیکشنری انگلیسی-آلمانی کامل (بدون ترجمهٔ فارسی)

---

## 📋 منابع داده

| منبع | محتوا | اندازه |
|------|-------|--------|
| **Goethe Institute** | ۳,۷۲۰ واژه سطح A1-B1 | صغیر |
| **kaikki.org** | معنی انگلیسی + نقش دستوری + IPA | ~۳۱۰ مگابایت |

---

## 🚀 مراحل اجرا (Windows/PowerShell)

### مرحله ۱: بررسی پیش‌نیازها

```powershell
# بررسی Python
python --version  # باید 3.11+

# بررسی curl (معمولاً موجود در Windows 10+)
curl --version
```

اگر `curl` موجود نیست:
- **Windows 10+**: از `Invoke-WebRequest` استفاده کنید (تغییری در اسکریپت نیست)
- **ورژن‌های قدیمی‌تر**: از WSL یا Git Bash استفاده کنید

---

### مرحله ۲: دانلود و اجرای اسکریپت

```powershell
cd German-AI-LMS\tools

# اجرا (در Windows/PowerShell)
python build_dictionary.py
```

**مدت زمان**: ۱۰–۳۰ دقیقه (بسته به سرعت اینترنت)

---

### مرحله ۳: نتیجهٔ انتظار‌رفته

```
════════════════════════════════════════════════════════════════════════════════
ساخت دیکشنری آلمانی (روش A: Goethe A1-B1 + kaikki.org)
════════════════════════════════════════════════════════════════════════════════

📚 بارگذاری فهرست Goethe...
  A1: 674 واژهٔ جدید
  A2: 674 واژهٔ جدید
  B1: 2372 واژهٔ جدید
✓ کل: 3720 واژهٔ منحصر

📖 بارگذاری معنی‌های kaikki...
  ⬇ de-extract.jsonl.gz (curl با resume)...
  ✓ دانلود: 295 MB
  ... 100000 خط (4%), 15 معنی یافت
  ...
✓ 2847 معنی استخراج شد

🔨 ادغام و ذخیره...

✅ دیکشنری ذخیره شد
📊 کل واژه‌ها: 3720
📊 با معنی‌های انگلیسی: 2847
📊 با نقش دستوری: 2531
📊 با IPA: 2156
💾 backend/data/german_dict.json

📝 نمونه‌های اول:
  ab                   [A1          ] off, away                           /ɔp/
  aber                 [A1          ] but, however                        /ˈaːbɐ/
  abend                [A1          ] evening                             /ˈaːbɛnt/
  ...
════════════════════════════════════════════════════════════════════════════════
✅ انجام شد!
```

---

## ⚠️ مشکل‌های متداول

### ❌ خطای: "جای curl موجود نیست"

**راه‌حل (PowerShell)**:

```powershell
# ایجاد فایل موقتی
$ProgressPreference = 'SilentlyContinue'
Invoke-WebRequest -Uri "https://kaikki.org/dictionary/downloads/de/de-extract.jsonl.gz" `
  -OutFile "$env:TEMP\de-extract.jsonl.gz"

# کپی به جایی که اسکریپت انتظار دارد
Copy-Item "$env:TEMP\de-extract.jsonl.gz" "tools/dict_cache/"
```

---

### ❌ خطای: "timeout" یا "interrupted"

**راه‌حل**:
- دانلود کائیکی بزرگ است (۳۱۰ مگابایت) و ممکن است قطع شود
- اسکریپت **خودکار** دوباره‌سعی می‌کند
- اگر ۳ بار ناموفق بود، دستی دانلود کنید:

```powershell
# در Windows، از لینک مستقیم استفاده کنید
# https://kaikki.org/dictionary/downloads/de/de-extract.jsonl.gz
# و فایل را در tools/dict_cache/ بگذارید

# سپس اسکریپت را دوباره اجرا کنید (کش استفاده می‌کند)
```

---

### ❌ خطای: "فایل ناقص"

```
⚠ فایل ناقص است (240 MB از ~295 MB)
توصیه: فایل را دوباره دانلود کنید یا اسکریپت را دوباره اجرا کنید
```

**راه‌حل**:
- دانلودر بهتری استفاده کنید (مثل **IDM** یا **Aria2**)
- یا دوباره اسکریپت را اجرا کنید (با resume)

---

## 📂 فایل‌های خروجی

```
backend/data/german_dict.json
├── "ab": {
│   "word": "ab",
│   "level": "A1",
│   "levels": ["A1", "A2"],
│   "article": null,
│   "en": "off, away",
│   "pos": "adv",
│   "ipa": "ɔp"
│ }
├── "aber": { ... }
└── ... (۳,۷۲۰ واژه)
```

---

## ✅ تست

پس از ساخت دیکشنری:

```bash
cd backend

# اطمینان از موجود بودن کتابخانه‌های لازم
pip install fastapi sqlmodel

# اجرای سرور
uvicorn app.main:app --reload
```

**تست در مرورگر** (یا با curl):

```
GET http://localhost:8000/api/dictionaries/search?q=ab
GET http://localhost:8000/api/dictionaries/search?q=haus
```

**خروجی انتظار‌رفته**:

```json
{
  "results": [
    {
      "word": "ab",
      "level": "A1",
      "levels": ["A1", "A2"],
      "en": "off, away",
      "pos": "adv",
      "ipa": "ɔp"
    }
  ]
}
```

---

## 🔄 اگر می‌خواهید دوباره اجرا کنید

```powershell
# حذف کش (برای دانلود تازه)
Remove-Item -Path "tools/dict_cache/" -Recurse

# حذف دیکشنری قدیم
Remove-Item -Path "backend/data/german_dict.json"

# اجرای دوباره
python build_dictionary.py
```

---

## 📞 اگر مشکل دارید

۱. بررسی کنید آیا Python و curl نصب شده‌اند
۲. تست اتصال اینترنت (مثلاً `curl https://google.com`)
۳. اگر kaikki ناموفق بود، تنها از Goethe استفاده می‌شود (۳,۷۲۰ واژه بدون معنی)
۴. اسکریپت را ۲–۳ بار اجرا کنید (resume کار می‌کند)

---

## 📊 نتایج انتظار‌رفته

| متغیر | مقدار |
|-------|-------|
| کل واژه‌ها | ۳,۷۲۰ |
| با معنی انگلیسی | ۲,۸۰۰+ |
| با نقش دستوری | ۲,۵۰۰+ |
| با IPA | ۲,۱۰۰+ |

---

✅ **پس از تکمیل، دیکشنری برای جستجوی دبل‌کلیک در رابط کاربری آماده است!**
