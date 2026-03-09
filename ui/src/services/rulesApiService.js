const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

async function getRules() {
  const res  = await fetch(`${BASE_URL}/rules`)
  const data = await res.json()
  if (!res.ok) throw new Error(data.error?.message || `Request failed: ${res.status}`)
  return data
}

async function putRules(rules) {
  const res = await fetch(`${BASE_URL}/rules`, {
    method:  'PUT',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify(rules),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error?.message || `Request failed: ${res.status}`)
  return data
}

export default { getRules, putRules }
