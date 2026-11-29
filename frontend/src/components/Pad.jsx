import { useEffect, useRef, useState } from 'react'

/* Drawing pad: pen/eraser/colors/undo/clear; works with mouse, touch & stylus. Saved as PNG dataURL. */
export default function Pad({ initial, onChange, onSave }) {
  const cv = useRef(); const hist = useRef([]); const drawing = useRef(false)
  const [color, setColor] = useState('#1e293b'); const [size, setSize] = useState(3); const [erase, setErase] = useState(false)
  const ctx = () => cv.current.getContext('2d')

  useEffect(() => {
    const c = cv.current; const r = c.getBoundingClientRect(); c.width = r.width * 2; c.height = r.height * 2
    ctx().fillStyle = '#fff'; ctx().fillRect(0, 0, c.width, c.height)
    if (initial) { const i = new Image(); i.onload = () => ctx().drawImage(i, 0, 0, c.width, c.height); i.src = initial }
  }, [initial])

  const pos = (e) => { const r = cv.current.getBoundingClientRect(); return [(e.clientX - r.left) * 2, (e.clientY - r.top) * 2] }
  const down = (e) => {
    cv.current.setPointerCapture(e.pointerId); drawing.current = true
    hist.current.push(ctx().getImageData(0, 0, cv.current.width, cv.current.height)); if (hist.current.length > 20) hist.current.shift()
    const g = ctx(); g.lineCap = g.lineJoin = 'round'; g.lineWidth = (erase ? size * 4 : size) * 2; g.strokeStyle = erase ? '#fff' : color
    g.beginPath(); const [x, y] = pos(e); g.moveTo(x, y); g.lineTo(x + 0.1, y + 0.1); g.stroke()
  }
  const move = (e) => { if (!drawing.current) return; const [x, y] = pos(e); ctx().lineTo(x, y); ctx().stroke() }
  const up = () => { if (!drawing.current) return; drawing.current = false; onChange(cv.current.toDataURL('image/png')) }
  const undo = () => { const h = hist.current.pop(); if (h) { ctx().putImageData(h, 0, 0); onChange(cv.current.toDataURL()) } }
  const clear = () => { if (!confirm('بوم پاک شود؟')) return; hist.current.push(ctx().getImageData(0, 0, cv.current.width, cv.current.height)); ctx().fillStyle = '#fff'; ctx().fillRect(0, 0, cv.current.width, cv.current.height); onChange(cv.current.toDataURL()) }
  const dl = () => { const a = document.createElement('a'); a.href = cv.current.toDataURL(); a.download = 'pad.png'; a.click() }

  return (
    <div>
      <div className="row wrap">
        {['#1e293b', '#dc2626', '#2563eb', '#16a34a'].map((c) => <button key={c} className="dot" style={{ background: c, outline: !erase && color === c ? '2px solid #000' : 'none' }} onClick={() => { setColor(c); setErase(false) }} />)}
        <input type="range" min="1" max="12" value={size} onChange={(e) => setSize(+e.target.value)} />
        <button className={erase ? 'on' : ''} onClick={() => setErase(!erase)}>🧽</button>
        <button onClick={undo}>↩️</button><button onClick={clear}>🗑️</button><button onClick={dl}>⬇️</button>
        <button className="primary" onClick={onSave}>💾 ذخیره</button>
      </div>
      <canvas ref={cv} className="pad" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up} />
    </div>
  )
}
