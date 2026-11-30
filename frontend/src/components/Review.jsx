import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { TAGS } from '../pages/Leitner.jsx'

/* Strict review: wrong cards are re-queued at the end and must be answered correctly
   before the session finishes; they don't get promoted that day (server enforces it). */
export default function Review({ boxId, mode, tag = '', level = 0, onClose }) {
  const [queue, setQueue] = useState(null)
  const [scheduled, setScheduled] = useState(true)
  const [show, setShow] = useState(false)
  const [typed, setTyped] = useState('')
  const [stat, setStat] = useState({ ok: 0, bad: 0 })
  const [noteOpen, setNoteOpen] = useState(false)

  useEffect(() => {
    api(`/leitner/boxes/${boxId}/review?mode=${mode}&tag=${tag}&level=${level}`).then((r) => { setQueue(r.cards); setScheduled(r.scheduled) })
  }, [])
  if (!queue) return <div className="card center">…</div>
  const c = queue[0]
  if (!c) return (
    <div className="card center"><h2>🎉 مرور تمام شد</h2>
      <p>درست: {stat.ok} · نادرست: {stat.bad}</p><button className="primary" onClick={onClose}>بازگشت</button></div>)

  const next = (known) => async () => {
    const upd = await api(`/leitner/cards/${c.id}/answer?scheduled=${scheduled}`, { method: 'POST', body: { known } })
    setStat((s) => ({ ok: s.ok + known, bad: s.bad + !known }))
    setQueue(known ? queue.slice(1) : [...queue.slice(1), { ...c, ...upd }])
    setShow(false); setTyped(''); setNoteOpen(false)
  }
  const saveNote = async (v) => { const u = await api(`/leitner/cards/${c.id}`, { method: 'PATCH', body: { user_note: v } }); setQueue([u, ...queue.slice(1)]) }
  const setTag = async (t) => { const u = await api(`/leitner/cards/${c.id}`, { method: 'PATCH', body: { tag: t } }); setQueue([u, ...queue.slice(1)]) }
  const speak = () => { const u = new SpeechSynthesisUtterance(c.word); u.lang = 'de-DE'; speechSynthesis.speak(u) }
  const correct = typed.trim().toLowerCase() === c.word.toLowerCase()

  return (
    <div className="review">
      <div className="row"><button className="ghost" onClick={onClose}>✕ خروج</button><div className="spacer" />
        <span className="muted">{queue.length} باقی‌مانده · ✅{stat.ok} ❌{stat.bad} · {scheduled ? 'مرور زمان‌بندی‌شده' : 'مرور آزاد'}</span></div>
      <div className="card flash">
        <span className="badge">جعبه {c.level}</span>
        <div className="meaning">{c.meaning || '—'}</div>
        {!show && <>
          <input dir="ltr" autoFocus placeholder="آلمانی را تایپ کنید (اختیاری)" value={typed} onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && setShow(true)} />
          <button className="primary" onClick={() => setShow(true)}>نمایش پاسخ</button></>}
        {show && <>
          <div className="word" dir="ltr">{c.article && !c.word.toLowerCase().startsWith(c.article) ? c.article + ' ' : ''}{c.word} <button className="ghost" onClick={speak}>🔊</button>
            {typed && <span>{correct ? ' ✅' : ' ❌'}</span>}</div>
          {c.pron && <div className="muted">{c.pron}</div>}
          {c.example && <div className="muted" dir="ltr">{c.example}<br />{c.example_fa}</div>}
          {c.note && <div className="muted" dir="auto">{c.note}</div>}
          <div className="row"><button className="bad" onClick={next(false)}>نمی‌دانستم ✗</button>
            <button className="good" onClick={next(true)}>می‌دانستم ✓</button></div></>}
        <div className="row">
          {TAGS.map((t) => <button key={t} className={`dot ${t} ${c.tag === t ? 'sel' : ''}`} onClick={() => setTag(c.tag === t ? '' : t)} />)}
          <button className="ghost" onClick={() => setNoteOpen(!noteOpen)}>📝 یادداشت{c.user_note ? ' •' : ''}</button></div>
        {noteOpen && <textarea key={c.id} defaultValue={c.user_note} placeholder="یادداشت شخصی…" onBlur={(e) => saveNote(e.target.value)} />}
      </div>
    </div>
  )
}
