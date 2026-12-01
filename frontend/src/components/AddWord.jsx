import { useEffect, useState } from 'react'
import { api } from '../api.js'

export default function AddWord({ onClose }) {
  const [boxes, setBoxes] = useState([])
  const [bid, setBid] = useState('')
  const [f, setF] = useState({ word: '', article: '', meaning: '', pron: '', example: '', example_fa: '', note: '' })
  const [msg, setMsg] = useState('')
  useEffect(() => {
    api('/leitner/boxes').then((b) => { setBoxes(b); setBid(localStorage.getItem('lastBox') || b[0]?.id || '') })
    const sel = String(window.getSelection?.() || '').trim()
    if (sel && sel.length < 60) setF((p) => ({ ...p, word: sel }))
  }, [])
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const save = async (keep) => {
    try {
      await api(`/leitner/boxes/${bid}/cards`, { method: 'POST', body: f })
      localStorage.setItem('lastBox', bid)
      setMsg('✅ به جعبه اضافه شد')
      setF({ word: '', article: '', meaning: '', pron: '', example: '', example_fa: '', note: '' })
      if (!keep) setTimeout(onClose, 600)
    } catch (e) { setMsg(e.message) }
  }
  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ marginTop: 0 }}><h3 style={{ margin: 0 }}>＋ افزودن لغت به جعبه لایتنر</h3><div className="spacer" /><button onClick={onClose}>✕</button></div>
        <div className="stack">
          <select value={bid} onChange={(e) => setBid(e.target.value)}>{boxes.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
          <div className="row" style={{ margin: 0 }}>
            <select value={f.article} onChange={set('article')} style={{ maxWidth: 90 }}><option value="">—</option><option>der</option><option>die</option><option>das</option></select>
            <input dir="ltr" placeholder="Wort (آلمانی)" value={f.word} onChange={set('word')} style={{ flex: 1 }} />
          </div>
          <input placeholder="معنی فارسی" value={f.meaning} onChange={set('meaning')} />
          <input placeholder="تلفظ فارسی" value={f.pron} onChange={set('pron')} />
          <input dir="ltr" placeholder="مثال آلمانی" value={f.example} onChange={set('example')} />
          <input placeholder="معنی مثال" value={f.example_fa} onChange={set('example_fa')} />
          <input placeholder="یادداشت" value={f.note} onChange={set('note')} />
          {msg && <div className="muted">{msg}</div>}
          <div className="row" style={{ margin: 0 }}>
            <button className="primary" disabled={!f.word.trim() || !bid} onClick={() => save(false)}>افزودن</button>
            <button disabled={!f.word.trim() || !bid} onClick={() => save(true)}>افزودن و ادامه</button>
          </div>
        </div>
      </div>
    </div>
  )
}
