import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api.js'
import { fa } from '../utils.js'

function Course({ c }) {
  const total = c.lessons.length
  const pct = total ? Math.round((c.done / total) * 100) : 0
  return (
    <div className="card">
      <div className="row wrap" style={{ margin: 0 }}>
        <h3 style={{ margin: 0 }}>📘 {c.title}</h3>
        {c.title !== c.name && <span className="pill" dir="ltr">{c.name}</span>}
        <div className="spacer" />
        <span className="badge violet">{fa(c.done)} / {fa(total)} درس</span>
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        <div className="bar grow"><i style={{ width: pct + '%' }} /></div>
        <small className="muted pagenum">{fa(pct)}٪</small>
      </div>

      <div className="lessons">
        {c.lessons.map((l, i) => (
          <Link key={l.key} className="lesson" to={`/practice/learn/lesson?key=${encodeURIComponent(l.key)}`}>
            <span className={'num' + (l.completed ? ' done' : '')}>{l.completed ? '✓' : fa(i + 1)}</span>
            <span className="grow">
              <span className="t">{l.title}</span>
              <span className="meta">
                <span>🔊 {fa(l.audio ?? 0)} صدا</span>
                <span>📄 {fa(l.docs ?? 0)} جزوه</span>
                <span>🧩 {fa(l.steps ?? 0)} صفحه</span>
              </span>
            </span>
            <span className="pbar">
              <span className="bar"><i style={{ width: (l.steps ? (l.step / l.steps) * 100 : 0) + '%' }} /></span>
              <small className="muted pagenum">{fa(l.step)}/{fa(l.steps)}</small>
            </span>
            <span className="muted">›</span>
          </Link>
        ))}
      </div>
    </div>
  )
}

export default function Learn() {
  const [courses, setCourses] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => { api('/learn/courses').then(setCourses).catch((e) => setErr(e.message)) }, [])

  return (
    <div>
      <div className="pagehead">
        <div>
          <h2>🎧 یادگیری</h2>
          <p>هر درس از چند صفحه تشکیل می‌شود؛ در هر صفحه یک فایل صوتی، جزوه‌ی همان صفحه را توضیح می‌دهد.</p>
        </div>
      </div>

      {err && <div className="err">{err}</div>}
      {!courses && !err && <div className="card muted">در حال بارگذاری…</div>}

      {courses && !courses.length && (
        <div className="card">
          <h3>هنوز درسی اضافه نشده</h3>
          <p className="muted">پوشه‌ی دوره‌ها را داخل <code>content/</code> بگذارید:</p>
          <pre className="dochtml" style={{ direction: 'ltr', textAlign: 'left', background: '#fafaff', borderRadius: 12, maxHeight: 'none' }}>{`content/
└── A1.1 - Menschen/
    ├── lesson.json              ← عنوان دوره (اختیاری)
    └── lektion-01/
        ├── 01-begruessung.mp3
        ├── 01-begruessung.pdf
        └── 02-zahlen.mp3 …`}</pre>
          <p className="muted">راهنمای کامل در <code>README.md</code> و <code>content/README.md</code> است.</p>
        </div>
      )}

      {courses?.map((c) => <Course key={c.name} c={c} />)}
    </div>
  )
}
