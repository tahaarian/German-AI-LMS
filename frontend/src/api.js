const KEY = 'token'
export const getToken = () => localStorage.getItem(KEY)
export const setToken = (t) => (t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY))
export const fileUrl = (path) => `/api/learn/file?path=${encodeURIComponent(path)}&t=${getToken()}`

export async function api(path, { method = 'GET', body, form } = {}) {
  const headers = { Authorization: `Bearer ${getToken()}` }
  let payload
  if (form) payload = form
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body) }
  const r = await fetch('/api' + path, { method, headers, body: payload })
  if (r.status === 401) { setToken(null); location.href = '/login'; throw new Error('unauthorized') }
  const data = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'خطا در درخواست')
  return data
}
