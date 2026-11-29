import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api.js'

export default function Learn() {
  const [courses, setCourses] = useState(null)
  useEffect(() => { api('/learn/courses').then(setCourses) }, [])
  if (!courses) return <div>…</div>
  return (
    <div>
      <h2>یادگیری</h2>
      {!courses.length && <div className="card">پوشه <code>content/</code> خالی است. پوشه‌ی دوره را آنجا بگذارید (راهنما در README).</div>}
      {courses.map((c) => (
        <div className="card" key={c.name}>
          <h3>{c.name} <span className="badge">{c.done}/{c.lessons.length}</span></h3>
          <div className="lessons">
            {c.lessons.map((l, i) => (
              <Link key={l.key} className="lesson" to={`/practice/learn/lesson?key=${encodeURIComponent(l.key)}`}>
                <span className="num">{l.completed ? '✓' : i + 1}</span>
                <span className="grow">{l.title}</span>
                <small className="muted">{l.step}/{l.steps}</small>
              </Link>))}
          </div>
        </div>))}
    </div>
  )
}
