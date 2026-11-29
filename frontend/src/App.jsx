import { useEffect, useState } from 'react'
import { Routes, Route, Navigate, NavLink, useNavigate } from 'react-router-dom'
import { api, getToken, setToken } from './api.js'
import Auth from './pages/Auth.jsx'
import Practice from './pages/Practice.jsx'
import Leitner from './pages/Leitner.jsx'
import Learn from './pages/Learn.jsx'
import Lesson from './pages/Lesson.jsx'

const Soon = ({ t }) => <div className="card center"><h2>{t}</h2><p className="muted">به‌زودی…</p></div>

function Shell() {
  const [user, setUser] = useState(null)
  const nav = useNavigate()
  useEffect(() => { api('/auth/me').then(setUser).catch(() => {}) }, [])
  const logout = () => { setToken(null); nav('/login') }
  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">🇩🇪 German AI LMS</div>
        <NavLink to="/test">📝 آزمون (Test)</NavLink>
        <NavLink to="/practice">🧠 تمرین (Practice)</NavLink>
        <NavLink to="/library">📚 کتابخانه (Library)</NavLink>
        <div className="spacer" />
        {user && <div className="user">👤 {user.name}<br />🔥 {user.streak} روز پیاپی</div>}
        <button className="ghost" onClick={logout}>خروج</button>
      </aside>
      <main className="main">
        <Routes>
          <Route path="test" element={<Soon t="آزمون" />} />
          <Route path="library" element={<Soon t="کتابخانه" />} />
          <Route path="practice" element={<Practice />} />
          <Route path="practice/leitner" element={<Leitner />} />
          <Route path="practice/learn" element={<Learn />} />
          <Route path="practice/learn/lesson" element={<Lesson />} />
          <Route path="*" element={<Navigate to="/practice" />} />
        </Routes>
      </main>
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
