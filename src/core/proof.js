import { apikey } from './demoBridge.js'
import { loadStyle } from '../ui/funnel.js'
loadStyle(new URL('./proof.css', import.meta.url))

export async function sendProof(payload) {
  const r = await fetch('https://qvhaikojlfpzzmcaucke.supabase.co/rest/v1/rpc/swimpyo_request_proof', {
    method: 'POST',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    cache: 'no-store',
    headers: { apikey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ payload }),
    signal: AbortSignal.timeout(15000),
  })
  if (!r.ok) throw Error('offline')
  const response = await r.json()
  if (response.error) throw Error(response.error)
  return response
}

function sample(title, rows) {
  const canvas = document.createElement('canvas')
  canvas.width = 1000
  canvas.height = 640
  const c = canvas.getContext('2d')
  c.fillStyle = '#f4f8fa'
  c.fillRect(0, 0, 1000, 640)
  c.fillStyle = '#103448'
  c.fillRect(0, 0, 1000, 140)
  function line(text, x, y, size, color) {
    c.font = 'bold ' + size + 'px sans-serif'
    c.fillStyle = color
    c.fillText(text, x, y, 890)
  }
  line('쉼표   /   가상 증빙 · 시연 전용', 52, 48, 26, '#75dfc6')
  line(title, 52, 109, 42, 'white')
  rows.forEach(([label, value], i) => {
    line(label, 52, 215 + i * 92, 29, '#476577')
    line(value, 285, 215 + i * 92, 31, '#103448')
    c.fillStyle = '#cedee7'
    c.fillRect(52, 244 + i * 92, 896, 2)
  })
  line('실제 발급 문서가 아닙니다.  ·  DEMO', 52, 591, 26, '#007362')
  return canvas.toDataURL('image/jpeg', 0.92)
}

export function proofPicker(host, title, rows, changed = () => {}) {
  host.className = 'docPicker'
  host.innerHTML =
    '<strong>증빙자료 첨부 (선택)</strong><small>시연용 이미지만 사용하세요. 실제 개인정보는 넣지 마세요.</small><div><button type="button" data-example>가상 증빙 첨부</button><button type="button" data-file>사진 선택</button></div><input hidden type="file" accept="image/png,image/jpeg"><small>JPG·PNG 한 장 · 최대 8MB · 전송 시 축소</small><figure hidden><img alt="첨부 증빙 미리보기"><button type="button" data-clear>첨부 삭제</button></figure><small role="status"></small>'
  const el = (s) => host.querySelector(s)
  const input = el('input')
  let value = '',
    pending = false
  function set(url) {
    value = url
    input.value = ''
    el('figure').hidden = !url
    if (url) el('img').src = url
    else el('img').removeAttribute('src')
    el('[role=status]').textContent = url ? '증빙 1장 선택 · 전송 후 최대 1시간 열람' : ''
    changed()
  }
  el('[data-example]').onclick = () => set(sample(title, rows()))
  el('[data-clear]').onclick = () => set('')
  el('[data-file]').onclick = () => input.click()
  input.onchange = async () => {
    const f = input.files[0]
    if (!f) return
    set('')
    pending = true
    host.querySelectorAll('button').forEach((b) => (b.disabled = true))
    try {
      if (!['image/jpeg', 'image/png'].includes(f.type) || f.size > 8388608) throw Error()
      const bitmap = await createImageBitmap(f)
      const canvas = document.createElement('canvas'),
        scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height))
      canvas.width = Math.max(1, Math.round(bitmap.width * scale))
      canvas.height = Math.max(1, Math.round(bitmap.height * scale))
      const c = canvas.getContext('2d')
      c.fillStyle = 'white'
      c.fillRect(0, 0, canvas.width, canvas.height)
      c.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      bitmap.close()
      const url = canvas.toDataURL('image/jpeg', 0.78)
      if (url.length > 800000) throw Error()
      set(url)
    } catch {
      el('[role=status]').textContent = '첨부하지 못했어요. 더 작은 JPG·PNG를 선택하세요.'
    } finally {
      pending = false
      host.querySelectorAll('button').forEach((b) => (b.disabled = false))
    }
  }
  return () => (pending ? null : value.split(',')[1] || '')
}
