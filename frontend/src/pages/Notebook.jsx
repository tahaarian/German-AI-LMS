import { useEffect, useState, useRef } from 'react'
import { api } from '../api.js'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import TextStyle from '@tiptap/extension-text-style'
import Color from '@tiptap/extension-color'
import FontFamily from '@tiptap/extension-font-family'
import Underline from '@tiptap/extension-underline'
import TextAlign from '@tiptap/extension-text-align'

const FontSize = TextStyle.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      fontSize: {
        default: null,
        parseHTML: (el) => el.style.fontSize || null,
        renderHTML: (a) => (a.fontSize ? { style: `font-size:${a.fontSize}` } : {}),
      },
    }
  },
})

export default function Notebook() {
  const [folders, setFolders] = useState([])
  const [notes, setNotes] = useState([])
  const [currentFolder, setCurrentFolder] = useState(null)
  const [currentNote, setCurrentNote] = useState(null)
  const [msg, setMsg] = useState('')
  const [showNewFolder, setShowNewFolder] = useState(false)
  const [folderName, setFolderName] = useState('')
  const saveTimer = useRef(null)

  const editor = useEditor({
    extensions: [
      StarterKit,
      FontSize,
      Color,
      Underline,
      FontFamily,
      TextAlign.configure({ types: ['heading', 'paragraph'] })
    ],
    content: '<p></p>',
    onUpdate: ({ editor }) => {
      if (!currentNote) return
      clearTimeout(saveTimer.current)
      saveTimer.current = setTimeout(() => {
        saveNote(editor.getHTML())
      }, 1000)
    }
  })

  useEffect(() => { loadFolders() }, [])

  useEffect(() => {
    if (currentFolder !== null) loadNotes(currentFolder)
  }, [currentFolder])

  const loadFolders = async () => {
    const f = await api('/notebooks/folders')
    setFolders(f)
  }

  const loadNotes = async (folderId) => {
    const n = await api(`/notebooks/notes${folderId ? `?folder_id=${folderId}` : ''}`)
    setNotes(n)
  }

  const createFolder = async () => {
    if (!folderName.trim()) return
    await api('/notebooks/folders', { method: 'POST', body: { name: folderName, parent_id: null } })
    setFolderName('')
    setShowNewFolder(false)
    loadFolders()
    setMsg('✅ پوشه ایجاد شد')
  }

  const deleteFolder = async (id) => {
    if (!confirm('پوشه حذف شود؟ یادداشت‌ها به ریشه منتقل می‌شوند.')) return
    await api(`/notebooks/folders/${id}`, { method: 'DELETE' })
    loadFolders()
    if (currentFolder === id) setCurrentFolder(null)
  }

  const createNote = async () => {
    const n = await api('/notebooks/notes', {
      method: 'POST',
      body: { title: 'یادداشت جدید', folder_id: currentFolder, content: '<p></p>' }
    })
    loadNotes(currentFolder)
    openNote(n.id)
  }

  const openNote = async (id) => {
    const n = await api(`/notebooks/notes/${id}`)
    setCurrentNote(n)
    editor?.commands.setContent(n.content)
  }

  const saveNote = async (content) => {
    if (!currentNote) return
    await api(`/notebooks/notes/${currentNote.id}`, {
      method: 'PUT',
      body: { content, title: currentNote.title }
    })
  }

  const updateTitle = async (title) => {
    if (!currentNote) return
    await api(`/notebooks/notes/${currentNote.id}`, {
      method: 'PUT',
      body: { title }
    })
    setCurrentNote({ ...currentNote, title })
    loadNotes(currentFolder)
  }

  const deleteNote = async (id) => {
    if (!confirm('یادداشت حذف شود؟')) return
    await api(`/notebooks/notes/${id}`, { method: 'DELETE' })
    if (currentNote?.id === id) {
      setCurrentNote(null)
      editor?.commands.setContent('<p></p>')
    }
    loadNotes(currentFolder)
  }

  return (
    <div className="nb-shell">
      <div className="nb-side">
        <div className="nb-side-head">
          <h3>📔 دفتر یادداشت</h3>
          <button className="btn-sm" onClick={() => setShowNewFolder(!showNewFolder)}>+ پوشه</button>
        </div>
        {showNewFolder && (
          <div className="nb-new-folder">
            <input
              type="text"
              placeholder="نام پوشه"
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && createFolder()}
            />
            <button className="btn-sm" onClick={createFolder}>✓</button>
          </div>
        )}
        <div className="nb-folders">
          <div
            className={currentFolder === null ? 'nb-folder active' : 'nb-folder'}
            onClick={() => setCurrentFolder(null)}
          >
            📂 همه یادداشت‌ها
          </div>
          {folders.map((f) => (
            <div
              key={f.id}
              className={currentFolder === f.id ? 'nb-folder active' : 'nb-folder'}
              onClick={() => setCurrentFolder(f.id)}
            >
              📁 {f.name}
              <button className="nb-del" onClick={(e) => { e.stopPropagation(); deleteFolder(f.id) }}>×</button>
            </div>
          ))}
        </div>
      </div>

      <div className="nb-list">
        <div className="nb-list-head">
          <button className="btn" onClick={createNote}>+ یادداشت جدید</button>
        </div>
        {notes.map((n) => (
          <div
            key={n.id}
            className={currentNote?.id === n.id ? 'nb-note-item active' : 'nb-note-item'}
            onClick={() => openNote(n.id)}
          >
            <div className="nb-note-title">{n.title}</div>
            <div className="nb-note-preview">{n.preview}</div>
            <button className="nb-del" onClick={(e) => { e.stopPropagation(); deleteNote(n.id) }}>حذف</button>
          </div>
        ))}
        {notes.length === 0 && <div className="empty">یادداشتی وجود ندارد</div>}
      </div>

      <div className="nb-editor">
        {currentNote ? (
          <>
            <div className="nb-editor-head">
              <input
                type="text"
                className="nb-title-input"
                value={currentNote.title}
                onChange={(e) => setCurrentNote({ ...currentNote, title: e.target.value })}
                onBlur={(e) => updateTitle(e.target.value)}
              />
            </div>
            <div className="nb-toolbar">
              <button onClick={() => editor.chain().focus().toggleBold().run()} className={editor?.isActive('bold') ? 'active' : ''}>B</button>
              <button onClick={() => editor.chain().focus().toggleItalic().run()} className={editor?.isActive('italic') ? 'active' : ''}>I</button>
              <button onClick={() => editor.chain().focus().toggleUnderline().run()} className={editor?.isActive('underline') ? 'active' : ''}>U</button>
              <span className="sep">|</span>
              <button onClick={() => editor.chain().focus().setTextAlign('left').run()}>چپ</button>
              <button onClick={() => editor.chain().focus().setTextAlign('center').run()}>وسط</button>
              <button onClick={() => editor.chain().focus().setTextAlign('right').run()}>راست</button>
              <span className="sep">|</span>
              <button onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}>H1</button>
              <button onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>H2</button>
              <button onClick={() => editor.chain().focus().toggleBulletList().run()}>•</button>
              <button onClick={() => editor.chain().focus().toggleOrderedList().run()}>1.</button>
              <span className="sep">|</span>
              <select onChange={(e) => editor.chain().focus().setMark('textStyle', { fontSize: e.target.value }).run()} defaultValue="16px" title="اندازه">
                {[12, 14, 16, 18, 20, 24, 28, 32, 40].map((s) => <option key={s} value={s + 'px'}>{s}</option>)}
              </select>
              <input type="color" onChange={(e) => editor.chain().focus().setColor(e.target.value).run()} title="رنگ متن" />
              <button onClick={() => editor.chain().focus().unsetColor().run()}>پاک کردن رنگ</button>
            </div>
            <EditorContent editor={editor} className="nb-content" />
          </>
        ) : (
          <div className="empty">یادداشتی انتخاب کنید</div>
        )}
      </div>

      {msg && <div className="toast">{msg}</div>}
    </div>
  )
}
