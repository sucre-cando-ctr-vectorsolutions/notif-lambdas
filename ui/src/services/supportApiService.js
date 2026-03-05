const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

async function searchMessages({ externalTenantId, applicationId, year, month, recipients, dateFrom, dateTo, statuses, sender, page, pageSize }) {
  const params = new URLSearchParams()
  params.set('externalTenantId', externalTenantId)
  if (applicationId) params.set('applicationId', applicationId)
  params.set('year', String(year))
  params.set('month', String(month))
  if (recipients && recipients.trim()) params.set('recipients', recipients.trim())
  if (dateFrom) params.set('dateFrom', dateFrom)
  if (dateTo) params.set('dateTo', dateTo)
  if (statuses && statuses.length > 0) statuses.forEach(s => params.append('statuses', s))
  if (sender && sender.trim()) params.set('sender', sender.trim())
  if (page && page > 1) params.set('page', String(page))
  if (pageSize && pageSize !== 20) params.set('pageSize', String(pageSize))

  const res = await fetch(`${BASE_URL}/messages/search?${params}`)
  const data = await res.json()
  if (!res.ok) throw new Error(data.error?.message || `Request failed: ${res.status}`)
  return data
}

async function getTimeline({ messageId, year, month, classifierVersion }) {
  const params = new URLSearchParams({ year: String(year), month: String(month) })
  if (classifierVersion) params.set('taxonomyVersion', classifierVersion)
  const res = await fetch(`${BASE_URL}/messages/${encodeURIComponent(messageId)}/timeline?${params}`)
  const data = await res.json()
  if (!res.ok) throw new Error(data.error?.message || `Request failed: ${res.status}`)
  return data
}

export default { searchMessages, getTimeline }
