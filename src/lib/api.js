export async function api(path, body) {
  let r
  try {
    r = await fetch(`/api/${path}`, body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  } catch {
    throw new Error('You seem to be offline. Check your connection and try again.')
  }
  const data = await r.json().catch(() => null)
  if (!r.ok || !data) throw Object.assign(new Error(data?.error || 'The salon site did not answer. Try again in a moment.'), { status: r.status })
  return data
}

// Emails the salon through Web3Forms, as the earlier sites did. The booking or check-in is
// already saved by then, so a failed email never gets in the client's way.
const INBOX = { booking: '4b370dcc-6fd1-4c70-ad6c-98ba1e9a9835', checkin: 'b403d4b5-f471-4cbd-8114-0643291aa449' }
export async function emailSalon(kind, subject, from, lines) {
  try {
    const r = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ access_key: INBOX[kind], subject, from_name: 'Touba Hair website', name: from.name, email: from.email, message: lines.filter(Boolean).join('\n') }),
    })
    return r.ok
  } catch {
    return false
  }
}
