# German AI LMS

پلتفرم یادگیری زبان آلمانی: Auth + منوی Test/Practice/Library + جعبه لایتنر + بخش یادگیری (صوت + جزوه + بوم).

## Stack
- Backend: Python, FastAPI, SQLModel, SQLite
- Frontend: React + Vite

## Setup
```bash
# Backend
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env        # SECRET_KEY را عوض کنید
uvicorn app.main:app --reload   # http://localhost:8000/docs

# Frontend (ترمینال دوم)
cd frontend
npm install
npm run dev                 # http://localhost:5173
```
تست سریع بک‌اند: `cd backend && python tests_smoke.py`

## Leitner
- جعبه‌ها ۱ تا ۵ با فاصله ۱، ۲، ۴، ۸، ۱۶ روز.
- جواب غلط ← برگشت به جعبه ۱ و باید همان روز دوباره درست جواب داده شود (و آن روز ارتقا نمی‌گیرد).
- مرور آزاد (همه/رنگ/یادداشت) زمان‌بندی را تغییر نمی‌دهد.
- ایمپورت: xlsx/csv/txt/Anki، ستون‌ها `word | meaning | note` (نمونه: `samples/words.csv` یا دکمه نمونه Excel).

## Learning content
مسیر `LEARN_DIR` (پیش‌فرض `content/`):
```
content/<course>/<lesson>/01-name.mp3 + 01-name.pdf|docx|png|txt
```
فایل‌های هم‌نام (audio و doc) یک step می‌شوند. نمونه: `content/sample-course/lesson-01`.

## Roadmap
Test, Library, speech recognition (Whisper/faster-whisper), German NLP (spaCy).
