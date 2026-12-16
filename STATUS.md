# German-AI-LMS: خلاصهٔ وضعیت و مراحل بعدی

**تاریخ**: ۱۱ آذر ۱۴۰۵ (۲ دسامبر ۲۰۲۶)

---

## ✅ اجزای تکمیل‌شده

### Backend (FastAPI + SQLModel + SQLite)
- ✅ **Auth**: JWT tokens, `current_user` dependency, hashlib.scrypt
- ✅ **Learn**: صفحات درس با صوت چندگانه، فایل‌های PDF متعدد
- ✅ **Leitner**: کارت‌های یادگیری، جعبه‌های A/B/C/D/E، حد روزانهٔ واژه‌های جدید
- ✅ **Notebook**: فولدرها و یادداشت‌ها (CRUD)
- ✅ **Dictionary**: جستجو در دیکشنری (به زودی داده‌دار می‌شود)
- ✅ `/api/health` برای بررسی سلامتی

### Frontend (React + Vite + RTL)
- ✅ **Vazirmatn**: فونت فارسی
- ✅ **Leitner Quiz**: رابط سوال‌و‌جواب با کارت‌های یادگیری
- ✅ **Learn Page**: نمایش دروس و صفحات متعدد
- ✅ **Notebook**: نویسندهٔ Tiptap، ۳ ستون، کنترل‌های رنگ و اندازهٔ فونت
- ✅ **Dictionary Modal**: پنجرهٔ جستجو (فعال شود پس از دانلود دیکشنری)
- ✅ **Navigation**: منوی سمت راست (Test / Practice / Library / Notebook)

### مدیریت محتوا
- ✅ `content/`: درس نمونه A1.1 + فایل‌های صوتی
- ✅ `backend/data/app.db`: پایگاه‌داده SQLite (خالی/نمونه‌ای)
- ✅ `backend/data/german_dict.json`: (در انتظار دانلود)

### اسناد
- ✅ README.md (English)
- ✅ content/README.md (Persian)
- ✅ **DICTIONARY_BUILD_GUIDE.md** (نویا): راهنمای روش A

---

## 🔴 مراحل باقی‌مانده (کاربر)

### مرحله ۱: ساخت دیکشنری (۱۰–۳۰ دقیقه)

```powershell
cd German-AI-LMS\tools
python build_dictionary.py
```

**نتیجهٔ انتظار‌رفته**: `backend/data/german_dict.json` (۳,۷۲۰ واژه)

👉 **راهنما**: `DICTIONARY_BUILD_GUIDE.md`

---

### مرحله ۲: تهیهٔ محیط (۳ دقیقه)

#### Backend:
```powershell
cd backend
pip install -r requirements.txt
```

#### Frontend:
```powershell
cd frontend
npm install
```

---

### مرحله ۳: حذف پایگاه‌داده قدیم (اختیاری)

```powershell
# اگر می‌خواهید با حالت تازه شروع کنید
Remove-Item backend\data\app.db -Force
```

---

### مرحله ۴: اجرا (در ۲ ترمینال جدا)

**ترمینال ۱** (Backend):
```powershell
cd backend
uvicorn app.main:app --reload
# بازدید: http://localhost:8000/api/health
```

**ترمینال ۲** (Frontend):
```powershell
cd frontend
npm run dev
# بازدید: http://localhost:5173
```

---

### مرحله ۵: اختبار

| ویژگی | مسیر | نوع آزمایش |
|------|------|----------|
| **Auth** | `/api/auth/register`, `/api/auth/login` | POST JSON |
| **Leitner** | `/api/leitner/decks` | GET (بعد از login) |
| **Learn** | `http://localhost:5173/learn` | رابط کاربری |
| **Dictionary** | دبل‌کلیک هر کلمهٔ آلمانی | Modal جستجو |
| **Notebook** | `http://localhost:5173/notebook` | نویسندهٔ ریچ تکست |

---

## 📂 ساختار پروژه (نهایی)

```
German-AI-LMS/
├── backend/
│   ├── app/
│   │   ├── main.py          (FastAPI app)
│   │   ├── auth.py          (JWT, hashlib.scrypt)
│   │   ├── models.py        (SQLModel)
│   │   ├── routers/
│   │   │   ├── auth_router.py
│   │   │   ├── leitner.py
│   │   │   ├── learn.py
│   │   │   ├── notebook_router.py
│   │   │   └── dictionary_router.py
│   │   └── dependencies.py  (current_user)
│   ├── data/
│   │   ├── app.db           (SQLite)
│   │   └── german_dict.json (۳,۷۲۰ واژه)
│   ├── requirements.txt
│   └── tests/tests_smoke.py
│
├── frontend/
│   ├── src/
│   │   ├── App.jsx          (Shell + Navigation)
│   │   ├── pages/
│   │   │   ├── Leitner.jsx
│   │   │   ├── Learn.jsx
│   │   │   ├── Lesson.jsx
│   │   │   └── Notebook.jsx
│   │   ├── components/
│   │   │   ├── Dictionary.jsx (Modal)
│   │   │   └── AddWord.jsx
│   │   ├── styles.css
│   │   └── utils.js
│   ├── package.json
│   └── vite.config.js
│
├── content/
│   ├── A1.1 - Menschen/
│   │   ├── lesson.json
│   │   └── lektion-01/
│   │       ├── audio-*.mp3
│   │       └── document-*.pdf
│   └── README.md
│
├── tools/
│   └── build_dictionary.py  (روش A: Goethe + kaikki)
│
├── DICTIONARY_BUILD_GUIDE.md
├── README.md
└── .gitignore
```

---

## 🔗 API Endpoints

| متد | مسیر | توضیح |
|-----|------|-------|
| POST | `/api/auth/register` | ثبت‌نام |
| POST | `/api/auth/login` | ورود |
| GET | `/api/leitner/decks` | فهرست‌دروس |
| GET | `/api/leitner/daily` | سؤالات روزانه |
| POST | `/api/leitner/answer` | پاسخ به سؤال |
| GET | `/api/learn/lessons` | فهرست درس‌ها |
| GET | `/api/learn/{lesson_id}` | جزئیات درس |
| GET | `/api/notebooks` | فهرست یادداشت‌ها |
| POST | `/api/notebooks/note` | ایجاد یادداشت |
| GET | `/api/dictionaries/search?q=word` | جستجوی دیکشنری |
| GET | `/api/health` | بررسی سلامتی |

---

## ⚙️ تنظیمات مهم

### `backend/app/config.py` (یا محیط):
```python
DATABASE_URL = "sqlite:///./data/app.db"
SECRET_KEY = "your-secret-key-here"  # برای production تغییر دهید
ALGORITHM = "HS256"
```

### `frontend/src/utils.js`:
```javascript
const API_BASE = 'http://localhost:8000/api';
```

---

## 🚨 نکات مهم

1. **حذف `app.db` قبل از اولین اجرا** (اگر می‌خواهید جدول‌ها تازه ایجاد شوند)
2. **npm install در frontend** (برای Tiptap و dependencies دیگر)
3. **دیکشنری اختیاری است**: بدون آن، modal بازدید نمی‌شود، اما باقی ویژگی‌ها کار می‌کنند
4. **Network**: اگر kaikki دانلود ناموفق بود، تنها Goethe واژگان بارگذاری می‌شود (بدون معنی)

---

## 📞 خطایا‌ی متداول

| خطا | راه‌حل |
|------|---------|
| `ModuleNotFoundError: fastapi` | `pip install -r requirements.txt` |
| `Cannot find module 'react'` | `npm install` در frontend |
| `CORS error` | مطمئن شوید Backend در `http://localhost:8000` اجرا می‌شود |
| `Dictionary search returns empty` | `build_dictionary.py` را اجرا کنید |
| `401 Unauthorized` | login کنید و token را در headers ارسال کنید |

---

## 🎯 اولویت‌های آینده (اختیاری)

- [ ] اضافه کردن واژگان B2–C1
- [ ] ترجمهٔ فارسی برای واژگان (روش B)
- [ ] تقویت Notebook (share، export)
- [ ] تاریخچهٔ یادگیری و آمار
- [ ] Android/iOS app

---

## ✅ خلاصه

✅ پروژه **آماده** برای استفاده است.  
✅ تنها کاری که باقی می‌ماند: **ساخت دیکشنری** (`build_dictionary.py`)  
✅ **بدون** دیکشنری، تمام ویژگی‌های دیگر کار می‌کنند.

**مدت زمان تا اولین اجرا**: ۳۰ دقیقه (اکثریت برای دانلود kaikki)

---

**🎉 موفق باشید!**
