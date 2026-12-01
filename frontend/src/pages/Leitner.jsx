import { useEffect, useState, useCallback } from 'react'
import { api } from '../api.js'
import Review from '../components/Review.jsx'
import Quiz from '../components/Quiz.jsx'

export const TAGS = ['red', 'orange', 'yellow', 'green', 'blue', 'purple']
const LV_DAYS = { 1: 1, 2: 2, 3: 4, 4: 8, 5: 16 }

export default function Leitner() {
  const [boxes, setBoxes] = useState([])
  const [cur, setCur] = useState(null)
  const [cards, setCards] = useState({ total: 0, items: [] })
  const [q, setQ] = useState(''); const [tag, setTag] = useState(''); const [level, setLevel] = useState(0)
  const [msg, setMsg] = useState('')
  const [review, setReview] = useState(null)
  const [dn, setDn] = useState(20)
  useEffect(() => { api('/auth/me').then((u) => setDn(u.daily_new ?? 20)).catch(() => {}) }, [])
  const saveDn = () => run(async () => { await api('/auth/settings', { method: 'PUT', body: { daily_new: Number(dn) || 0 } }); setMsg('✅ تنظیمات ذخیره شد'); loadBoxes() })
  const [form, setForm] = useState({ word: '', meaning: '', note: '' })

  const loadBoxes = useCallback(async () => {
    const b = await api('/leitner/boxes'); setBoxes(b)
    setCur((c) => b.find((x) => x.id === c) ? c : b[0]?.id ?? null)
  }, [])
  const loadCards = useCallback(async () => {
    if (!cur) return setCards({ total: 0, items: [] })
    const p = new URLSearchParams({ q, tag, level, limit: 1000 })
    setCards(await api(`/leitner/boxes/${cur}/cards?${p}`))
  }, [cur, q, tag, level])
  useEffect(() => { loadBoxes() }, [loadBoxes])
  useEffect(() => { const t = setTimeout(loadCards, 200); return () => clearTimeout(t) }, [loadCards])
  const refresh = () => { loadBoxes(); loadCards() }
  const box = boxes.find((b) => b.id === cur)
  const run = async (fn) => { try { setMsg(''); await fn() } catch (e) { setMsg(e.message) } }

  const newBox = () => run(async () => {
    const name = prompt('نام جعبه جدید:'); if (!name) return
    const b = await api('/leitner/boxes', { method: 'POST', body: { name } }); await loadBoxes(); setCur(b.id)
  })
  const renameBox = () => run(async () => {
    const name = prompt('نام جدید:', box.name); if (name) { await api(`/leitner/boxes/${cur}`, { method: 'PATCH', body: { name } }); loadBoxes() }
  })
  const delBox = () => run(async () => {
    if (confirm(`جعبه «${box.name}» با همه لغاتش حذف شود؟`)) { await api(`/leitner/boxes/${cur}`, { method: 'DELETE' }); loadBoxes() }
  })
  const add = (e) => { e.preventDefault(); run(async () => {
    await api(`/leitner/boxes/${cur}/cards`, { method: 'POST', body: form })
    setForm({ word: '', meaning: '', note: '' }); refresh()
  }) }
  const upload = (e) => run(async () => {
    const file = e.target.files[0]; if (!file) return
    const fd = new FormData(); fd.append('file', file)
    const r = await api(`/leitner/boxes/${cur}/import`, { method: 'POST', form: fd })
    setMsg(`✅ ${r.added} لغت اضافه شد، ${r.skipped} تکراری/خالی رد شد`); e.target.value = ''; refresh()
  })
  const patch = (c, d) => run(async () => { await api(`/leitner/cards/${c.id}`, { method: 'PATCH', body: d }); loadCards() })
  const del = (c) => run(async () => { if (confirm('حذف شود؟')) { await api(`/leitner/cards/${c.id}`, { method: 'DELETE' }); refresh() } })

  if (review?.mode === 'quiz') return <Quiz boxId={cur} onClose={() => { setReview(null); refresh() }} />
  if (review) return <Review boxId={cur} {...review} onClose={() => { setReview(null); refresh() }} />

  return (
    <div>
      <h2>جعبه لایتنر</h2>
      <div className="row wrap">
        {boxes.map((b) => (
          <button key={b.id} className={'chip ' + (b.id === cur ? 'on' : '')} onClick={() => setCur(b.id)}>
            {b.name} <span className="badge">{b.total}</span>{b.due > 0 && <span className="badge red">{b.due}</span>}
          </button>))}
        <button className="chip" onClick={newBox}>＋ جعبه جدید</button>
        
      </div>
      {msg && <div className="note">{msg}</div>}
      {!box && <div className="card center">یک جعبه بسازید تا شروع کنید.</div>}
      {box && <>
        <div className="card">
          <div className="levels">
            {[1, 2, 3, 4, 5].map((l) => (
              <button key={l} className={'level ' + (level === l ? 'on' : '')} onClick={() => setLevel(level === l ? 0 : l)}>
                <b>جعبه {l}</b><span>{box.levels[l].count} لغت</span>
                <small>هر {LV_DAYS[l]} روز · {box.levels[l].due} موعد</small>
              </button>))}
          </div>
          <div className="row wrap">
            <label className="muted">لغت جدید در روز:
              <input type="number" min="0" max="500" value={dn} onChange={(e) => setDn(e.target.value)} onBlur={saveDn} style={{ width: 70, margin: '0 6px' }} />
            </label>
          </div>
          <div className="row wrap">
            <button className="primary" disabled={!box.due} onClick={() => setReview({ mode: 'due' })}>▶ مرور امروز ({box.due})</button>
            <button onClick={() => setReview({ mode: 'quiz' })} disabled={box.total < 4}>🎯 آزمون ۴گزینه‌ای</button>
            <button onClick={() => setReview({ mode: 'all' })} disabled={!box.total}>مرور آزاد همه</button>
            <button onClick={() => setReview({ mode: 'notes' })}>مرور یادداشت‌ها</button>
            <span className="muted">مرور با رنگ:</span>
            {TAGS.map((t) => <button key={t} className={'dot ' + t} title={t} onClick={() => setReview({ mode: 'tag', tag: t })} />)}
            <div className="spacer" />
            <button className="ghost" onClick={renameBox}>✏️</button><button className="ghost" onClick={delBox}>🗑️</button>
          </div>
        </div>

        <div className="card">
          <h3>افزودن لغت</h3>
          <form className="row wrap" onSubmit={add}>
            <input dir="ltr" placeholder="Wort (آلمانی)" value={form.word} onChange={(e) => setForm({ ...form, word: e.target.value })} required />
            <input placeholder="معنی" value={form.meaning} onChange={(e) => setForm({ ...form, meaning: e.target.value })} />
            <input placeholder="یادداشت / مثال" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
            <button className="primary">افزودن</button>
          </form>
          <div className="row wrap" style={{ marginTop: 10 }}>
            <label className="btn">📥 ایمپورت Excel / CSV / TXT<input type="file" hidden accept=".xlsx,.csv,.txt,.tsv" onChange={upload} /></label>
            <a className="muted" href="/api/leitner/sample.xlsx">نمونه Excel</a>
            <span className="muted">ستون‌ها: word | meaning | note</span>
          </div>
        </div>

        <div className="card">
          <div className="row wrap">
            <input placeholder="🔍 جستجو…" value={q} onChange={(e) => setQ(e.target.value)} />
            <select value={tag} onChange={(e) => setTag(e.target.value)}>
              <option value="">همه رنگ‌ها</option>{TAGS.map((t) => <option key={t}>{t}</option>)}
            </select>
            <span className="muted">{cards.total} نتیجه</span>
          </div>
          <table>
            <thead><tr><th>کلمه آلمانی</th><th>آرتیکل</th><th>معنی فارسی</th><th>تلفظ فارسی</th><th>یادداشت</th><th>جعبه</th><th>رنگ</th><th></th></tr></thead>
            <tbody>{cards.items.map((c) => (
              c.kind === 'header' ? <tr key={c.id} className="sechead"><td colSpan={8}>{c.meaning}</td></tr> :
              <tr key={c.id}>
                <td dir="ltr"><b>{c.word}</b>{c.example && <div className="muted" dir="ltr">{c.example}<br />{c.example_fa}</div>}</td>
                <td dir="ltr">{c.article || '–'}</td><td>{c.meaning}</td><td>{c.pron}</td>
                <td className="muted">{c.note}{c.user_note && <div>📝 {c.user_note}</div>}</td>
                <td>{c.level}</td>
                <td><select value={c.tag} onChange={(e) => patch(c, { tag: e.target.value })}>
                  <option value="">—</option>{TAGS.map((t) => <option key={t}>{t}</option>)}</select></td>
                <td><button className="ghost" onClick={() => { const n = prompt('یادداشت:', c.user_note); if (n !== null) patch(c, { user_note: n }) }}>📝</button>
                  <button className="ghost" onClick={() => del(c)}>🗑️</button></td>
              </tr>))}</tbody>
          </table>
        </div>
      </>}
    </div>
  )
}
