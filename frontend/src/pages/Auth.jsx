import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { setToken } from '../api.js'

export default function Auth() {
  const [mode, setMode] = useState('login')
  const [f, setF] = useState({ name: '', email: '', password: '' })
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')
  const nav = useNavigate()
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function submit(e) {
    e.preventDefault(); setErr('')
    try {
      const r = mode === 'login'
        ? await fetch('/api/auth/login', { method: 'POST', body: new URLSearchParams({ username: f.email, password: f.password }) })
        : await fetch('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) })
      const d = await r.json()
      if (!r.ok) throw new Error(d.detail || 'خطا')
      setToken(d.token || d.access_token)
      if (mode === 'register') { setOk('✅ ثبت‌نام با موفقیت انجام شد! در حال ورود…'); setTimeout(() => { window.location.href = '/practice' }, 1200) }
      else window.location.href = '/practice'
    } catch (e) { setErr(e.message) }
  }
  return (
    <div className="authwrap">
      <form className="card auth" onSubmit={submit}>
        <h1>🇩🇪 German AI LMS</h1>
        <div className="tabs">
          <button type="button" className={mode === 'login' ? 'on' : ''} onClick={() => setMode('login')}>ورود</button>
          <button type="button" className={mode === 'register' ? 'on' : ''} onClick={() => setMode('register')}>ثبت‌نام</button>
        </div>
        {mode === 'register' && <input placeholder="نام" value={f.name} onChange={set('name')} />}
        <input type="email" dir="ltr" placeholder="Email" value={f.email} onChange={set('email')} required />
        <input type="password" dir="ltr" placeholder="Password" value={f.password} onChange={set('password')} required />
        {err && <div className="err">{err}</div>}
        {ok && <div className="note" style={{ color: '#16a34a' }}>{ok}</div>}
        <button className="primary">{mode === 'login' ? 'ورود' : 'ساخت حساب'}</button>
      </form>
    </div>
  )
}
