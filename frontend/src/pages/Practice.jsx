import { Link } from 'react-router-dom'
export default function Practice() {
  return (
    <div>
      <h2>تمرین</h2>
      <div className="grid">
        <Link className="card tile" to="/practice/leitner"><div className="big">🗃️</div><h3>جعبه لایتنر</h3><p className="muted">مرور هوشمند لغات با فاصله‌گذاری</p></Link>
        <Link className="card tile" to="/practice/learn"><div className="big">🎧</div><h3>یادگیری</h3><p className="muted">درس‌های صوتی همراه با جزوه و بوم نوشتاری</p></Link>
      </div>
    </div>
  )
}
