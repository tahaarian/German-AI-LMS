import { useEffect, useState } from 'react'
import { Routes, Route, Navigate, NavLink, useNavigate } from 'react-router-dom'
import { api, getToken, setToken } from './api.js'
import Auth from './pages/Auth.jsx'
import Practice from './pages/Practice.jsx'
import Leitner from './pages/Leitner.jsx'
import Learn from './pages/Learn.jsx'
import Lesson from './pages/Lesson.jsx'
import Notebook from './pages/Notebook.jsx'
import Dictionary from './components/Dictionary.jsx'

const Soon = ({ t, icon }) => (
  <div className="card center" style={{ padding: 56 }}>
    <div style={{ fontSize: 44 }}>{icon}</div>
    <h2 style={{ marginTop: 10 }}>{t}</h2>
    <p className="muted">این بخش در نسخه‌ی بعدی فعال می‌شود.</p>
  </div>
)

const NAV = [
  { to: '/test', icon: '📝', label: 'آزمون', en: 'Test' },
  { to: '/practice', icon: '🧠', label: 'تمرین', en: 'Practice' },
  { to: '/notebook', icon: '📔', label: 'دفتر', en: 'Notebook' },
  { to: '/library', icon: '📚', label: 'کتابخانه', en: 'Library' },
]

function Shell() {
  const [user, setUser] = useState(null)
  const nav = useNavigate()
  const [dictWord, setDictWord] = useState('')
  const [dictOpen, setDictOpen] = useState(false)
  useEffect(() => {
    const h = () => {
      const w = (window.getSelection()?.toString() || '').trim()
      if (w && w.length < 40 && !/\s/.test(w) && /\p{L}/u.test(w)) {
        const cleanWord = w.replace(/[.,;:!?()"«»]/g, '')
        setDictWord(cleanWord)
        setDictOpen(true)
      }
    }
    document.addEventListener('dblclick', h)
    return () => document.removeEventListener('dblclick', h)
  }, [])
  useEffect(() => { api('/auth/me').then(setUser).catch(() => {}) }, [])
  const logout = () => { setToken(null); nav('/login') }
  const initials = (user?.name || '?').trim().slice(0, 2).toUpperCase()

  return (
    <div className="shell">
      {(dictWord || dictOpen) && <Dictionary word={dictWord} onClose={() => { setDictWord(''); setDictOpen(false); }} />}
      <aside className="side">
        <div className="brand">
          <span className="logo">DE</span>
          <div>
            <b>Deutsch AI</b>
            <small>Learning Platform</small>
          </div>
        </div>

        <div className="navlabel">منوی اصلی</div>
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to}>
            <span className="ic">{n.icon}</span>
            <span className="grow">{n.label} <span className="muted">({n.en})</span></span>
          </NavLink>
        ))}

        <div className="navlabel">تمرین</div>
        <NavLink to="/practice/leitner"><span className="ic">🗃️</span><span className="grow">فلش‌کارت لایتنر</span></NavLink>
        <NavLink to="/practice/learn"><span className="ic">🎧</span><span className="grow">درس‌های صوتی</span></NavLink>

        <div className="navlabel">ابزار</div>
        <button className="nav-btn" onClick={() => setDictOpen(true)}><span className="ic">🔖</span><span className="grow">فرهنگ لغت</span></button>

        <button className="chip" style={{ margin: '0 0 8px', width: '100%' }} onClick={logout}>🚪 خروج از حساب</button>
        <div className="usercard">
          <div className="avatar">{initials}</div>
          <div className="grow">
            <div className="nm">{user?.name || 'کاربر'}</div>
            <div className="subt">🔥 {user?.streak ?? 0} روز پیاپی</div>
          </div>
          <button className="ghost" title="خروج" onClick={logout}>⏻</button>
        </div>
      </aside>

      <div className="grow" style={{ minWidth: 0 }}>
        <nav className="mobilebar">
          {NAV.map((n) => <NavLink key={n.to} to={n.to}>{n.icon} {n.label}</NavLink>)}
          <NavLink to="/practice/leitner">🗃️ لایتنر</NavLink>
          <NavLink to="/practice/learn">🎧 درس‌ها</NavLink>
          <button className="nav-btn-mobile" onClick={() => setDictOpen(true)}>🔖 فرهنگ</button>
        </nav>
        <main className="main">
          <Routes>
            <Route path="test" element={<Soon t="آزمون" icon="📝" />} />
            <Route path="library" element={<Soon t="کتابخانه" icon="📚" />} />
            <Route path="practice" element={<Practice />} />
            <Route path="practice/leitner" element={<Leitner />} />
            <Route path="practice/learn" element={<Learn />} />
            <Route path="practice/learn/lesson" element={<Lesson />} />
            <Route path="notebook" element={<Notebook />} />
            <Route path="*" element={<Navigate to="/practice" />} />
          </Routes>
        </main>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Auth />} />
      <Route path="/*" element={getToken() ? <Shell /> : <Navigate to="/login" />} />
    </Routes>
  )
}
