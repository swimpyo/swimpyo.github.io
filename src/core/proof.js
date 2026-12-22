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

export function proofPicker(host, changed = () => {}) {
  host.className = 'docPicker'
  host.innerHTML =
    '<strong>증빙자료 첨부 (선택)</strong><small>시연용 이미지만 사용하세요. 실제 진단서나 개인정보는 첨부하지 마세요.</small><div><button type="button" data-example>가상 진단서 첨부</button><button type="button" data-file>사진 선택</button></div><input hidden type="file" accept="image/png,image/jpeg"><small>JPG·PNG 한 장 · 최대 8MB · 전송 시 축소</small><figure hidden><img alt="첨부 증빙 미리보기"><button type="button" data-clear>첨부 삭제</button></figure><small role="status"></small>'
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
  el('[data-example]').onclick = async () => {
    pending = true
    host.querySelectorAll('button').forEach((b) => (b.disabled = true))
    try {
      const response = await fetch(new URL('./demo-certificate.jpg', import.meta.url))
      if (!response.ok) throw Error()
      const bytes = new Uint8Array(await response.arrayBuffer())
      if (bytes[0] !== 255 || bytes[1] !== 216) throw Error()
      let binary = ''
      for (let i = 0; i < bytes.length; i += 8192)
        binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
      set('data:image/jpeg;base64,' + btoa(binary))
      el('[role=status]').textContent = '가상 진단서 1장 · 시연 전용 · 최대 1시간 열람'
    } catch {
      set('')
      el('[role=status]').textContent = '가상 진단서를 불러오지 못했어요. 다시 선택하세요.'
    } finally {
      pending = false
      host.querySelectorAll('button').forEach((b) => (b.disabled = false))
    }
  }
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
