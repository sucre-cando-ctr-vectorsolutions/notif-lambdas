import { useState } from 'react'
import { Search, ChevronDown, ChevronUp } from 'lucide-react'

const KNOWN_TENANTS = [
  { value: 'tenant-seed',  label: 'Tenant Seed (tenant-seed)' },
  { value: 'acme-corp',    label: 'Acme Corp (acme-corp)' },
  { value: 'beta-tenant',  label: 'Beta Tenant (beta-tenant)' },
  { value: 'test-org',     label: 'Test Org (test-org)' },
  { value: '__custom__',   label: 'Custom…' },
]

const CURRENT_YEAR = new Date().getFullYear()
const YEARS = [CURRENT_YEAR - 1, CURRENT_YEAR, CURRENT_YEAR + 1]

const MONTHS = [
  { value: 1,  label: 'January' },
  { value: 2,  label: 'February' },
  { value: 3,  label: 'March' },
  { value: 4,  label: 'April' },
  { value: 5,  label: 'May' },
  { value: 6,  label: 'June' },
  { value: 7,  label: 'July' },
  { value: 8,  label: 'August' },
  { value: 9,  label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
]

const ALL_STATUSES = [
  'SUBMITTED', 'INTRANSIT', 'DELIVERY',
  'BOUNCE', 'COMPLAINT', 'DELIVERYDELAY',
  'REJECT', 'SUPPRESSED', 'ERROR',
]

const PAGE_SIZES = [10, 20, 50, 100]

const CLASSIFIER_VERSIONS = [
  { value: 'v1', label: 'v1 — Rule-based' },
  { value: 'v2', label: 'v2 — Rule-graph' },
]

export default function SearchForm({ onSearch, loading }) {
  const now = new Date()
  const [tenantSelect, setTenantSelect] = useState('tenant-seed')
  const [customTenant, setCustomTenant] = useState('')
  const [year, setYear]   = useState(CURRENT_YEAR)
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [applicationId, setApplicationId] = useState('00000000-0000-0000-0000-000000000000')
  const [recipients, setRecipients] = useState('')
  const [sender, setSender] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo]     = useState('')
  const [statuses, setStatuses] = useState([])
  const [pageSize, setPageSize] = useState(20)
  const [classifierVersion, setClassifierVersion] = useState('v2')
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [dateError, setDateError] = useState('')

  const externalTenantId = tenantSelect === '__custom__' ? customTenant : tenantSelect

  function toggleStatus(s) {
    setStatuses(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s])
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (!externalTenantId.trim()) return

    // Validate date range falls within the selected year/month partition
    if (dateFrom || dateTo) {
      const partitionStart = new Date(year, month - 1, 1)
      const partitionEnd   = new Date(year, month, 1)

      if (dateFrom && dateTo) {
        const from = new Date(dateFrom)
        const to   = new Date(dateTo)
        if (from >= to) {
          setDateError('"Date from" must be before "Date to".')
          return
        }
        if (from < partitionStart || from >= partitionEnd) {
          setDateError(`"Date from" must be within ${MONTHS[month - 1].label} ${year}.`)
          return
        }
        if (to <= partitionStart || to > partitionEnd) {
          setDateError(`"Date to" must be within ${MONTHS[month - 1].label} ${year}.`)
          return
        }
      } else {
        setDateError('Both "Date from" and "Date to" are required when filtering by date range.')
        return
      }
    }

    setDateError('')
    onSearch({
      externalTenantId: externalTenantId.trim(),
      applicationId: applicationId.trim() || null,
      year,
      month,
      recipients: recipients || null,
      sender: sender || null,
      dateFrom: dateFrom ? new Date(dateFrom).toISOString() : null,
      dateTo:   dateTo   ? new Date(dateTo).toISOString()   : null,
      statuses: statuses.length > 0 ? statuses : null,
      pageSize,
      page: 1,
      classifierVersion,
    })
  }

  const inputClass = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white'
  const labelClass = 'block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide'

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 space-y-4">
      <h2 className="text-base font-semibold text-gray-800">Search Messages</h2>

      {/* Tenant */}
      <div>
        <label className={labelClass}>Tenant</label>
        <select
          value={tenantSelect}
          onChange={e => setTenantSelect(e.target.value)}
          className={inputClass}
          required
        >
          {KNOWN_TENANTS.map(t => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>
        {tenantSelect === '__custom__' && (
          <input
            type="text"
            placeholder="Enter tenant ID"
            value={customTenant}
            onChange={e => setCustomTenant(e.target.value)}
            className={`${inputClass} mt-2`}
            required
          />
        )}
      </div>

      {/* Application ID */}
      <div>
        <label className={labelClass}>Application ID</label>
        <input
          type="text"
          placeholder="e.g. app-001"
          value={applicationId}
          onChange={e => setApplicationId(e.target.value)}
          className={inputClass}
        />
      </div>

      {/* Year + Month */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>Year</label>
          <select value={year} onChange={e => setYear(Number(e.target.value))} className={inputClass}>
            {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <div>
          <label className={labelClass}>Month</label>
          <select value={month} onChange={e => setMonth(Number(e.target.value))} className={inputClass}>
            {MONTHS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
        </div>
      </div>

      {/* Recipients */}
      <div>
        <label className={labelClass}>Recipients (optional)</label>
        <input
          type="text"
          placeholder="alice@example.com, bob@example.com"
          value={recipients}
          onChange={e => setRecipients(e.target.value)}
          className={inputClass}
        />
        <p className="text-xs text-gray-400 mt-1">Comma-separated, up to 25 addresses</p>
      </div>

      {/* Advanced toggle */}
      <button
        type="button"
        onClick={() => setShowAdvanced(v => !v)}
        className="flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-800 transition-colors"
      >
        {showAdvanced ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        {showAdvanced ? 'Hide' : 'Show'} advanced filters
      </button>

      {showAdvanced && (
        <div className="space-y-4 pt-1 border-t border-gray-100">
          {/* Sender */}
          <div>
            <label className={labelClass}>Sender address (optional)</label>
            <input
              type="text"
              placeholder="noreply@yourdomain.com"
              value={sender}
              onChange={e => setSender(e.target.value)}
              className={inputClass}
            />
          </div>

          {/* Date range */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Date from</label>
              <input
                type="datetime-local"
                value={dateFrom}
                onChange={e => { setDateFrom(e.target.value); setDateError('') }}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Date to</label>
              <input
                type="datetime-local"
                value={dateTo}
                onChange={e => { setDateTo(e.target.value); setDateError('') }}
                className={inputClass}
              />
            </div>
            {dateError && (
              <div className="col-span-2 flex items-start gap-2 bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-lg px-3 py-2">
                <span className="mt-0.5">⚠</span>
                <span>{dateError}</span>
              </div>
            )}
          </div>

          {/* Status filter */}
          <div>
            <label className={labelClass}>Status filter (optional)</label>
            <div className="grid grid-cols-3 gap-1 mt-1">
              {ALL_STATUSES.map(s => (
                <label key={s} className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 hover:text-gray-900">
                  <input
                    type="checkbox"
                    checked={statuses.includes(s)}
                    onChange={() => toggleStatus(s)}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  {s}
                </label>
              ))}
            </div>
          </div>

          {/* Inference version */}
          <div>
            <label className={labelClass}>Inference version</label>
            <div className="flex gap-2 mt-1">
              {CLASSIFIER_VERSIONS.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setClassifierVersion(value)}
                  className={`flex-1 py-1.5 px-3 rounded-lg border text-xs font-medium transition-colors ${
                    classifierVersion === value
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : 'bg-white border-gray-300 text-gray-600 hover:border-blue-400 hover:text-blue-600'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Page size */}
          <div>
            <label className={labelClass}>Results per page</label>
            <select value={pageSize} onChange={e => setPageSize(Number(e.target.value))} className={inputClass}>
              {PAGE_SIZES.map(ps => <option key={ps} value={ps}>{ps}</option>)}
            </select>
          </div>
        </div>
      )}

      <button
        type="submit"
        disabled={loading || !externalTenantId.trim()}
        className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white font-semibold py-2.5 px-4 rounded-lg transition-colors text-sm"
      >
        {loading ? (
          <>
            <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
            Searching…
          </>
        ) : (
          <>
            <Search size={16} />
            Search
          </>
        )}
      </button>
    </form>
  )
}
