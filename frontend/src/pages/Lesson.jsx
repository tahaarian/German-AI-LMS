import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { api, fileUrl } from '../api.js'
import { fa } from '../utils.js'
import Pad from '../components/Pad.jsx'

const ICON = { pdf: '📕', docx: '📘', txt: '📄', md: '📄', png: '🖼️', jpg: '🖼️', jpeg: '🖼️', webp: '🖼️', gif: '🖼️' }

function Doc({ doc }) {
  const [html, setHtml] = useState('')
  useEffect(() => {
    setHtml('')
    if (doc && ['docx', 'txt', 'md'].includes(doc.type))
      api(`/learn/doc-html?path=${encodeURIComponent(doc.path)}`).then((r) => setHtml(r.html)).catch((e) => setHtml(e.message))
  }, [doc?.path])
  if (!doc) return <div className="empty">🧾<div>برای این صفحه جزوه‌ای نیست</div></div>
  const url = fileUrl(doc.path)
  if (doc.type === 'pdf') return <iframe className="docframe" src={url} title={doc.name} />
  if (['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(doc.type)) return <img className="docimg" src={url} alt={doc.name} />
  return <div className="dochtml" dir="auto" dangerouslySetInnerHTML={{ __html: html }} />
}

const clock = (s) => {
  if (!isFinite(s)) return '۰:۰۰'
  const m = Math.floor(s / 60), r = Math.floor(s % 60)
  return fa(m) + ':' + fa(String(r).padStart(2, '0'))
}

export default function Lesson() {
  const [sp] = useSearchParams()
  const key = sp.get('key')
  const [L, setL] = useState(null)
  const [step, setStep] = useState(0)
  const [notes, setNotes] = useState('')
  const [saved, setSaved] = useState('')
  const [rate, setRate] = useState(1)
  const [auto, setAuto] = useState(true)
  const [docIdx, setDocIdx] = useState(0)
  const [tab, setTab] = useState('pad')
  const [t, setT] = useState({ cur: 0, dur: 0 })
  const audio = useRef()
  const drawing = useRef('')

  useEffect(() => {
    api(`/learn/lesson?key=${encodeURIComponent(key)}`).then((d) => {
      setL(d)
      setStep(Math.min(d.step, Math.max(0, d.steps.length - 1)))
      setNotes(d.notes || '')
      drawing.current = d.drawing || ''
    }).catch(() => setL({ error: true }))
  }, [key])

  const save = async (d) => {
    await api(`/learn/lesson?key=${encodeURIComponent(key)}`, { method: 'PUT', body: d })
    setSaved('ذخیره شد ✓')
    setTimeout(() => setSaved(''), 1400)
  }
  useEffect(() => { if (L && !L.error) save({ step }) }, [step])
  useEffect(() => { if (audio.current) audio.current.playbackRate = rate }, [rate, step])
  useEffect(() => { setDocIdx(0) }, [step])
  useEffect(() => { setT({ cur: 0, dur: 0 }) }, [step])

  const steps = L?.steps || []
  const s = steps[step]
  const go = (n) => setStep(Math.max(0, Math.min(steps.length - 1, n)))
  const finished = L?.completed

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return
      if (e.key === 'ArrowLeft') go(step + 1)
      if (e.key === 'ArrowRight') go(step - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [step, steps.length])

  const docs = s?.docs || []
  const pct = useMemo(() => (steps.length ? Math.round(((step + 1) / steps.length) * 100) : 0), [step, steps.length])

  if (!L) return <div className="card muted">در حال بارگذاری…</div>
  if (L.error) return <div className="card">این درس پیدا نشد. <Link to="/practice/learn">بازگشت</Link></div>

  const finish = async () => { await save({ completed: true }); setL({ ...L, completed: true }) }

  return (
    <div>
      <div className="crumbs">
        <Link to="/practice/learn">یادگیری</Link> <span>›</span>
        {L.course && <><span>{L.course}</span> <span>›</span></>}
        <span>{L.title}</span>
      </div>

      <div className="lessonhead">
        <h2>{L.title}</h2>
        {finished && <span className="badge green">تمام‌شده ✓</span>}
        <span className="muted">{saved}</span>
        <div className="spacer" />
        <span className="pill">صفحه {fa(step + 1)} از {fa(steps.length)}</span>
        <span className="pill">{fa(pct)}٪ مسیر</span>
      </div>
      {L.description && <p className="muted" style={{ marginTop: -6 }}>{L.description}</p>}

      {!s ? (
        <div className="card empty">این درس هنوز فایلی ندارد.</div>
      ) : (
        <>
          <div className="stepper" style={{ marginBottom: 12 }}>
            {steps.map((x, i) => (
              <button key={i} className={'chip' + (i === step ? ' on' : '')} onClick={() => go(i)}>
                {fa(x.n ?? i + 1)}. {x.title}
              </button>
            ))}
          </div>

          <div className="lessongrid">
            {/* ---------- main column ---------- */}
            <div>
              <div className="card" style={{ marginTop: 0 }}>
                <div className="row" style={{ marginTop: 0 }}>
                  <h3 style={{ margin: 0 }}>{fa(s.n)}. {s.title}</h3>
                  <div className="spacer" />
                  {s.audio && <span className="badge violet">🔊 صوتی</span>}
                  {docs.length > 0 && <span className="badge">📄 {fa(docs.length)} جزوه</span>}
                </div>
                {s.subtitle && <p className="muted" style={{ margin: '4px 0 0' }}>{s.subtitle}</p>}
              </div>

              {s.audio && (
                <div className="card" style={{ marginTop: 0 }}>
                  <div className="player" style={{ margin: 0 }}>
                    <audio
                      key={s.audio} ref={audio} src={fileUrl(s.audio)} controls
                      onLoadedMetadata={(e) => { audio.current.playbackRate = rate; setT({ cur: 0, dur: e.target.duration }) }}
                      onTimeUpdate={(e) => setT((p) => ({ ...p, cur: e.target.currentTime }))}
                      onEnded={() => { if (auto && step < steps.length - 1) go(step + 1) }}
                    />
                    <div className="row wrap" style={{ margin: 0 }}>
                      <button onClick={() => (audio.current.currentTime -= 5)} title="۵ ثانیه عقب">⏪ ۵s</button>
                      <button onClick={() => (audio.current.currentTime += 5)} title="۵ ثانیه جلو">۵s ⏩</button>
                      <span className="pill pagenum">{clock(t.cur)} / {clock(t.dur)}</span>
                      <div className="spacer" />
                      <label className="pill" style={{ gap: 6 }}>
                        سرعت
                        <select value={rate} onChange={(e) => setRate(+e.target.value)}
                          style={{ border: 'none', background: 'transparent', padding: 0, fontSize: 12.5 }}>
                          {[0.5, 0.75, 1, 1.25, 1.5, 2].map((r) => <option key={r} value={r}>{r}x</option>)}
                        </select>
                      </label>
                      <button className={auto ? 'on' : ''} onClick={() => setAuto(!auto)} title="رفتن خودکار به صفحه بعد">
                        {auto ? '🔁 پخش پیوسته' : '⏹ توقف در پایان'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="card" style={{ marginTop: 0, padding: 0, overflow: 'hidden' }}>
                <div className="viewer">
                  <div className="vtop">
                    {docs.length > 1 ? (
                      <div className="row" style={{ margin: 0, gap: 6, flexWrap: 'wrap' }}>
                        {docs.map((d, i) => (
                          <button key={d.path} className={'chip' + (i === docIdx ? ' on' : '')}
                            style={{ padding: '4px 10px', fontSize: 12.5 }} onClick={() => setDocIdx(i)}>
                            {ICON[d.type] || '📄'} {d.name}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <span className="muted" style={{ direction: 'ltr' }}>{docs[0]?.name || '—'}</span>
                    )}
                    <div className="spacer" />
                    {docs[docIdx] && (
                      <a href={fileUrl(docs[docIdx].path)} target="_blank" rel="noreferrer" className="pill">↗ باز کردن</a>
                    )}
                  </div>
                  <Doc doc={docs[docIdx]} />
                </div>
              </div>

              <div className="row">
                <button onClick={() => go(step - 1)} disabled={!step}>→ قبلی</button>
                <button className="primary" onClick={() => go(step + 1)} disabled={step === steps.length - 1}>بعدی ←</button>
                <div className="spacer" />
                {!finished && <button className="good" onClick={finish}>✓ اتمام درس</button>}
              </div>
            </div>

            {/* ---------- side column ---------- */}
            <div className="stickycol">
              <div className="card" style={{ marginTop: 0 }}>
                <div className="tabs">
                  <button className={tab === 'pad' ? 'on' : ''} onClick={() => setTab('pad')}>✍️ بوم</button>
                  <button className={tab === 'notes' ? 'on' : ''} onClick={() => setTab('notes')}>📝 یادداشت</button>
                  <button className={tab === 'pages' ? 'on' : ''} onClick={() => setTab('pages')}>🧩 صفحه‌ها</button>
                </div>
                <div style={{ marginTop: 10 }}>
                  {tab === 'pad' && <Pad initial={L.drawing} onChange={(d) => { drawing.current = d }} onSave={() => save({ drawing: drawing.current })} />}
                  {tab === 'notes' && (
                    <textarea className="notes" value={notes} placeholder="یادداشت این درس… (خودکار ذخیره می‌شود)"
                      onChange={(e) => setNotes(e.target.value)} onBlur={() => save({ notes })} />
                  )}
                  {tab === 'pages' && (
                    <div className="stack" style={{ maxHeight: '46vh', overflow: 'auto' }}>
                      {steps.map((x, i) => (
                        <button key={i} className={'levelbox' + (i === step ? ' on' : '')} style={{ cursor: 'pointer' }}
                          onClick={() => { go(i); setTab('pad') }}>
                          <span className="row" style={{ margin: 0, gap: 8 }}>
                            <span className="badge violet">{fa(x.n ?? i + 1)}</span>
                            <span>{x.title}</span>
                          </span>
                          <span className="muted" style={{ fontSize: 12 }}>{x.audio ? '🔊' : ''} {x.docs?.length ? '📄' + fa(x.docs.length) : ''}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="card">
                <div className="kv"><span className="muted">پیشرفت درس</span><span>{fa(pct)}٪</span></div>
                <div className="bar" style={{ marginTop: 6 }}><i style={{ width: pct + '%' }} /></div>
                <div className="kv" style={{ marginTop: 8 }}><span className="muted">صفحه فعلی</span><span>صفحه {fa(step + 1)}</span></div>
                <div className="kv"><span className="muted">صفحات باقی‌مانده</span><span>{fa(Math.max(0, steps.length - step - 1))}</span></div>
                <hr className="sep" />
                <p className="muted" style={{ margin: 0, fontSize: 12 }}>کلید ← و → برای جابه‌جایی بین صفحه‌ها</p>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
