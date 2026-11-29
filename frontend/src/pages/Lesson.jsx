import { useEffect, useRef, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { api, fileUrl } from '../api.js'
import Pad from '../components/Pad.jsx'

function Doc({ doc }) {
  const [html, setHtml] = useState('')
  useEffect(() => {
    setHtml('')
    if (doc && ['docx', 'txt', 'md'].includes(doc.type))
      api(`/learn/doc-html?path=${encodeURIComponent(doc.path)}`).then((r) => setHtml(r.html)).catch((e) => setHtml(e.message))
  }, [doc?.path])
  if (!doc) return <div className="muted center">برای این بخش جزوه‌ای نیست</div>
  const url = fileUrl(doc.path)
  if (doc.type === 'pdf') return <iframe className="docframe" src={url} title={doc.name} />
  if (['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(doc.type)) return <img className="docimg" src={url} alt={doc.name} />
  return <div className="dochtml" dir="auto" dangerouslySetInnerHTML={{ __html: html }} />
}

export default function Lesson() {
  const [sp] = useSearchParams(); const key = sp.get('key')
  const [L, setL] = useState(null); const [step, setStep] = useState(0)
  const [notes, setNotes] = useState(''); const [saved, setSaved] = useState('')
  const [rate, setRate] = useState(1); const [tab, setTab] = useState('pad')
  const audio = useRef(); const drawing = useRef('')

  useEffect(() => { api(`/learn/lesson?key=${encodeURIComponent(key)}`).then((d) => { setL(d); setStep(Math.min(d.step, Math.max(0, d.steps.length - 1))); setNotes(d.notes); drawing.current = d.drawing }) }, [key])
  const save = async (d) => { await api(`/learn/lesson?key=${encodeURIComponent(key)}`, { method: 'PUT', body: d }); setSaved('ذخیره شد ✓'); setTimeout(() => setSaved(''), 1500) }
  useEffect(() => { if (audio.current) audio.current.playbackRate = rate }, [rate, step])
  useEffect(() => { if (L) save({ step }) }, [step])
  if (!L) return <div>…</div>
  const s = L.steps[step]
  const go = (n) => setStep(Math.max(0, Math.min(L.steps.length - 1, n)))
  const finish = async () => { await save({ completed: true }); setL({ ...L, completed: true }) }

  return (
    <div>
      <div className="row"><Link to="/practice/learn">← دروس</Link><h2 style={{ margin: 0 }}>{L.title}</h2><div className="spacer" />
        <span className="muted">{saved}</span>{L.completed && <span className="badge green">تمام‌شده</span>}</div>
      {!s ? <div className="card">این درس فایلی ندارد.</div> : <>
        <div className="row wrap steps">
          {L.steps.map((x, i) => <button key={i} className={'chip ' + (i === step ? 'on' : '')} onClick={() => go(i)}>{i + 1}. {x.title}</button>)}
        </div>
        <div className="lessongrid">
          <div className="card">
            {s.audio && <div className="player">
              <audio key={s.audio} ref={audio} controls src={fileUrl(s.audio)} onLoadedMetadata={() => (audio.current.playbackRate = rate)} onEnded={() => step < L.steps.length - 1 && go(step + 1)} />
              <div className="row">
                <button onClick={() => (audio.current.currentTime -= 5)}>⏪ ۵ث</button>
                <button onClick={() => (audio.current.currentTime += 5)}>۵ث ⏩</button>
                <select value={rate} onChange={(e) => setRate(+e.target.value)}>{[0.5, 0.75, 1, 1.25, 1.5].map((r) => <option key={r} value={r}>{r}x</option>)}</select>
              </div></div>}
            <Doc doc={s.doc} />
          </div>
          <div className="card">
            <div className="tabs"><button className={tab === 'pad' ? 'on' : ''} onClick={() => setTab('pad')}>✍️ بوم</button>
              <button className={tab === 'notes' ? 'on' : ''} onClick={() => setTab('notes')}>📝 یادداشت</button></div>
            {tab === 'pad' && <Pad initial={L.drawing} onChange={(d) => { drawing.current = d }} onSave={() => save({ drawing: drawing.current })} />}
            {tab === 'notes' && <textarea className="notes" value={notes} placeholder="یادداشت‌های این درس…" onChange={(e) => setNotes(e.target.value)} onBlur={() => save({ notes })} />}
          </div>
        </div>
        <div className="row"><button onClick={() => go(step - 1)} disabled={!step}>قبلی</button>
          <button onClick={() => go(step + 1)} disabled={step === L.steps.length - 1}>بعدی</button><div className="spacer" />
          {!L.completed && <button className="primary" onClick={finish}>✓ اتمام درس</button>}</div></>}
    </div>
  )
}
