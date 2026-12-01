import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { api, fileUrl } from '../api.js'
import { fa } from '../utils.js'
import Pad from '../components/Pad.jsx'
import AddWord from '../components/AddWord.jsx'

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
  const [aIdx, setAIdx] = useState(0)
  const [addOpen, setAddOpen] = useState(false)
  const [zoom, setZoom] = useState(false)
  const [zl, setZl] = useState(100)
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
  useEffect(() => { document.querySelectorAll('audio').forEach((x) => (x.playbackRate = rate)) }, [rate, step])
  useEffect(() => { setDocIdx(0); setAIdx(0) }, [step])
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
  const audios = s?.audios?.length ? s.audios : s?.audio ? [{ path: s.audio, name: s.audio }] : []
  const curAudio = audios[aIdx]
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

              {audios.length > 0 && (
                <div className="card" style={{ marginTop: 0 }}>
                  <div className="row wrap" style={{ margin: '0 0 8px' }}>
                    <b>🔊 فایل‌های صوتی ({fa(audios.length)})</b>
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
                  {audios.map((a, i) => (
                    <div key={a.path} className="player" style={{ margin: '0 0 8px' }}>
                      <div className="muted" style={{ direction: 'ltr', fontSize: 12.5, marginBottom: 4 }}>{fa(i + 1)}. {a.name}</div>
                      <audio
                        src={fileUrl(a.path)} controls style={{ width: '100%' }}
                        onLoadedMetadata={(e) => { e.target.playbackRate = rate }}
                        onPlay={(e) => { document.querySelectorAll('audio').forEach((x) => { if (x !== e.target) x.pause() }); e.target.playbackRate = rate }}
                        onEnded={(e) => {
                          const all = [...document.querySelectorAll('audio')], j = all.indexOf(e.target)
                          if (j < all.length - 1) all[j + 1].play()
                          else if (auto && step < steps.length - 1) go(step + 1)
                        }}
                      />
                    </div>
                  ))}
                </div>
              )}

              {docs.length === 0 && <div className="card" style={{ marginTop: 0 }}><Doc doc={null} /></div>}
              {docs.map((d, i) => (
                <div key={d.path} className="card" style={{ marginTop: 0, padding: 0, overflow: 'hidden' }}>
                  <div className="viewer">
                    <div className="vtop">
                      <span className="muted" style={{ direction: 'ltr' }}>{ICON[d.type] || '📄'} {fa(i + 1)}. {d.name}</span>
                      <div className="spacer" />
                      <button className="pill" onClick={() => { setDocIdx(i); setZl(100); setZoom(true) }}>🔍 بزرگ‌نمایی</button>
                      <a href={fileUrl(d.path)} target="_blank" rel="noreferrer" className="pill">↗ باز کردن</a>
                    </div>
                    <Doc doc={d} />
                  </div>
                </div>
              ))}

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
                <button className="primary" style={{ width: '100%', marginBottom: 10 }} onClick={() => setAddOpen(true)}>＋ افزودن لغت به جعبه لایتنر</button>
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
      {addOpen && <AddWord onClose={() => setAddOpen(false)} />}
      {zoom && docs[docIdx] && (
        <div className="zoomov">
          <div className="zbar">
            <b>{docs[docIdx].name}</b>
            {docs.length > 1 && docs.map((d, i) => <button key={d.path} className={'chip' + (i === docIdx ? ' on' : '')} onClick={() => setDocIdx(i)}>{d.name}</button>)}
            <div className="spacer" />
            {['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(docs[docIdx].type) && <>
              <button onClick={() => setZl(Math.max(25, zl - 25))}>−</button><span>{fa(zl)}٪</span><button onClick={() => setZl(zl + 25)}>＋</button></>}
            <button onClick={() => setZoom(false)}>✕ بستن</button>
          </div>
          <div className="zbody">
            {['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(docs[docIdx].type)
              ? <img className="docimg" style={{ width: zl + '%' }} src={fileUrl(docs[docIdx].path)} alt="" />
              : <Doc doc={docs[docIdx]} />}
          </div>
        </div>
      )}
    </div>
  )
}
