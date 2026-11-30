import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { fa } from '../utils.js'

/* Random 4-option quiz: German word -> pick the Persian meaning, then show full card info. */
export default function Quiz({ boxId, onClose }) {
  const [qs, setQs] = useState(null)
  const [i, setI] = useState(0)
  const [pick, setPick] = useState(null)
  const [score, setScore] = useState(0)
  const [err, setErr] = useState('')

  const load = () => { setQs(null); setI(0); setPick(null); setScore(0)
    api(`/leitner/boxes/${boxId}/quiz?n=10`).then(setQs).catch((e) => setErr(e.message)) }
  useEffect(load, [])
  if (err) return <div className="card center"><p className="err">{err}</p><button onClick={onClose}>بازگشت</button></div>
  if (!qs) return <div className="card center">…</div>
  if (i >= qs.length) return (
    <div className="card center"><h2>🎯 آزمون تمام شد</h2>
      <p>نمره: {fa(score)} از {fa(qs.length)}</p>
      <button className="primary" onClick={load}>آزمون جدید</button> <button onClick={onClose}>بازگشت</button></div>)

  const q = qs[i], c = q.card, done = pick !== null
  const choose = (k) => { if (done) return; setPick(k); if (k === q.answer) setScore(score + 1) }
  return (
    <div className="card center" style={{ maxWidth: 560, margin: '0 auto' }}>
      <div className="muted">سؤال {fa(i + 1)} از {fa(qs.length)}</div>
      <h1 dir="ltr" style={{ margin: '16px 0' }}>{c.word}</h1>
      <div style={{ display: 'grid', gap: 8 }}>
        {q.options.map((o, k) => (
          <button key={k} onClick={() => choose(k)} disabled={done && k !== q.answer && k !== pick}
            style={done ? (k === q.answer ? { background: '#16a34a', color: '#fff' } : k === pick ? { background: '#dc2626', color: '#fff' } : {}) : {}}>
            {o}
          </button>))}
      </div>
      {done && (
        <div className="card" style={{ marginTop: 16, textAlign: 'right' }}>
          <h2 dir="ltr" style={{ textAlign: 'left' }}>
            {c.article && !c.word.toLowerCase().startsWith(c.article + ' ') ? c.article + ' ' : ''}{c.word}
          </h2>
          <p><b>{c.meaning}</b>{c.pron && <span className="muted"> · {c.pron}</span>}</p>
          {c.example && <p dir="ltr" style={{ textAlign: 'left' }}>{c.example}</p>}
          {c.example_fa && <p className="muted">{c.example_fa}</p>}
          {c.note && <p className="muted">{c.note}</p>}
          <button className="primary" onClick={() => { setI(i + 1); setPick(null) }}>
            {i + 1 >= qs.length ? 'نتیجه' : 'بعدی ←'}</button>
        </div>)}
    </div>
  )
}
