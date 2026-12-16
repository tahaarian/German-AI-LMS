import { useState, useEffect } from 'react'
import { api } from '../api.js'

export default function Dictionary({ word, onClose }) {
  const [searchInput, setSearchInput] = useState(word || '')
  const [suggestions, setSuggestions] = useState([])
  const [current, setCurrent] = useState(null)
  const [loading, setLoading] = useState(false)
  const [mode, setMode] = useState(word ? 'search' : 'input') // 'input', 'search' یا 'detail'

  // وقتی word prop تغییر کند
  useEffect(() => {
    if (word && word.trim().length > 0) {
      setSearchInput(word)
      fetchSuggestions(word)
      setMode('search')
    } else {
      setMode('input')
    }
  }, [word])

  const fetchSuggestions = (term) => {
    if (!term || term.trim().length < 1) {
      setSuggestions([])
      return
    }

    setLoading(true)
    setMode('search')
    setSuggestions([])
    setCurrent(null)

    api(`/dictionaries/suggest?term=${encodeURIComponent(term.toLowerCase())}`)
      .then((data) => {
        setSuggestions(Array.isArray(data) ? data : [])
        setLoading(false)
      })
      .catch((err) => {
        console.error('suggest error:', err)
        setSuggestions([])
        setLoading(false)
      })
  }

  const handleSearch = (e) => {
    e.preventDefault()
    if (searchInput.trim()) {
      fetchSuggestions(searchInput)
    }
  }

  const handleInputChange = (e) => {
    setSearchInput(e.target.value)
  }

  // وقتی یک تخمین انتخاب شود
  const selectSuggestion = async (item) => {
    setMode('detail')
    setLoading(true)
    
    try {
      const wordValue = item.value || item.label
      const result = await api(`/dictionaries/word?word=${encodeURIComponent(wordValue.toLowerCase())}`)
      setCurrent(result)
    } catch (err) {
      console.error('word error:', err)
      setCurrent({ notfound: true, word: item.value || item.label })
    } finally {
      setLoading(false)
    }
  }

  // برگشت به جستجو
  const backToSearch = () => {
    setMode('search')
    setCurrent(null)
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal dict-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>🔖 فرهنگ لغت بیاموز</h3>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>

        <div className="dict-body">
          {mode === 'input' ? (
            // حالت ورودی: فرم جستجو
            <form onSubmit={handleSearch} className="dict-search-form">
              <input
                type="text"
                placeholder="واژه‌ی آلمانی را بنویسید..."
                value={searchInput}
                onChange={handleInputChange}
                autoFocus
                className="dict-search-input"
              />
              <button type="submit" className="dict-search-btn">جستجو</button>
            </form>
          ) : loading ? (
            <div className="dict-loading">درحال بارگیری...</div>
          ) : mode === 'search' ? (
            // حالت جستجو: نمایش تخمین‌ها
            <>
              {suggestions && suggestions.length > 0 ? (
                <div className="dict-suggestions">
                  <div className="dict-hint">تخمین‌های مشابه:</div>
                  {suggestions.map((item, idx) => (
                    <div
                      key={idx}
                      className="dict-suggest-item"
                      onClick={() => selectSuggestion(item)}
                    >
                      <div className="dict-suggest-label">{item.label}</div>
                      {item.partOfSpeeches && item.partOfSpeeches.length > 0 && (
                        <div className="dict-suggest-pos">
                          {item.partOfSpeeches.join(' • ')}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="dict-empty">
                  هیچ نتیجه‌ای برای «{searchInput}» یافت نشد.
                </div>
              )}
            </>
          ) : current ? (
            // حالت جزئیات: نمایش معنی و مثال
            <>
              {current.notfound ? (
                <div className="dict-empty">
                  واژه «{current.word}» در فرهنگ یافت نشد.
                </div>
              ) : (
                <div className="dict-detail">
                  <button className="dict-back-btn" onClick={backToSearch}>
                    ← بازگشت
                  </button>

                  <div className="dict-word-header">
                    <h4 className="dict-word-title" dir="ltr">{current.word}</h4>
                    {current.pronunciation && (
                      <span className="dict-pronunciation">{current.pronunciation}</span>
                    )}
                  </div>

                  {current.entries && current.entries.length > 0 && (
                    <div className="dict-section">
                      <div className="dict-section-label">تعریف‌ها:</div>
                      <div className="dict-section-content">
                        {current.entries.map((entry, idx) => (
                          <div key={idx} className="dict-entry-item">
                            {entry.pos && (
                              <span className="dict-pos-badge">[{entry.pos}]</span>
                            )}
                            <span>{entry.meaning}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {current.examples && current.examples.length > 0 && (
                    <div className="dict-section">
                      <div className="dict-section-label">مثال‌ها:</div>
                      <div className="dict-examples">
                        {current.examples.map((ex, i) => (
                          <div key={i} className="dict-example-block">
                            <div className="dict-example-de" dir="ltr">{ex.de}</div>
                            <div className="dict-example-fa">{ex.fa}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {current.notes && (
                    <div className="dict-section">
                      <div className="dict-section-label">توضیح دستوری:</div>
                      <div className="dict-section-content">
                        {current.notes}
                      </div>
                    </div>
                  )}

                  <div className="dict-footer">
                    <small>منبع: dic.b-amooz.com</small>
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  )
}
