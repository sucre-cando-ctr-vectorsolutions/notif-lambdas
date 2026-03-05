import { ChevronLeft, ChevronRight, Inbox } from 'lucide-react'

// API returns status in lowercase (e.g. "delivery"); normalise for badge lookup
const STATUS_STYLES = {
  delivery:      'bg-green-100 text-green-800',
  submitted:     'bg-blue-100 text-blue-800',
  intransit:     'bg-sky-100 text-sky-800',
  bounce:        'bg-red-100 text-red-800',
  complaint:     'bg-orange-100 text-orange-800',
  deliverydelay: 'bg-yellow-100 text-yellow-800',
  reject:        'bg-red-200 text-red-900',
  suppressed:    'bg-gray-200 text-gray-700',
  error:         'bg-rose-100 text-rose-800',
}

function StatusBadge({ status }) {
  const key = (status || '').toLowerCase()
  const cls = STATUS_STYLES[key] || 'bg-gray-100 text-gray-600'
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${cls}`}>
      {status ? status.toUpperCase() : '—'}
    </span>
  )
}

function formatDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

export default function MessagesTable({ messages, pagination, selectedId, onSelect, onPageChange }) {
  if (!messages) return null

  if (messages.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 flex flex-col items-center text-gray-400">
        <Inbox size={40} className="mb-3 text-gray-300" />
        <p className="text-sm font-medium">No messages found</p>
        <p className="text-xs mt-1">Try adjusting your search filters</p>
      </div>
    )
  }

  const totalCount = pagination?.totalCount
  const count = totalCount ?? messages.length

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between">
        <span className="text-sm font-semibold text-gray-700">
          {count} message{count !== 1 ? 's' : ''} found
        </span>
        {pagination && (
          <span className="text-xs text-gray-400">Page {pagination.page}</span>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-xs text-gray-500 uppercase tracking-wide">
            <tr>
              <th className="px-4 py-3 text-left font-semibold">Message ID</th>
              <th className="px-4 py-3 text-left font-semibold">Recipient</th>
              <th className="px-4 py-3 text-left font-semibold">Subject</th>
              {messages.some(m => m.status) && (
                <th className="px-4 py-3 text-left font-semibold">Status</th>
              )}
              {messages.some(m => m.lastEventAt) && (
                <th className="px-4 py-3 text-left font-semibold">Date</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {messages.map(msg => (
              <tr
                key={msg.id}
                onClick={() => onSelect(msg)}
                className={`cursor-pointer transition-colors hover:bg-blue-50 ${selectedId === msg.id ? 'bg-blue-50 border-l-4 border-blue-500' : ''}`}
              >
                <td className="px-4 py-3 font-mono text-xs text-blue-700 max-w-[180px] truncate">
                  {msg.id}
                </td>
                <td className="px-4 py-3 text-gray-700 max-w-[180px] truncate">
                  {msg.recipient || '—'}
                </td>
                <td className="px-4 py-3 text-gray-600 text-xs max-w-[220px] truncate">
                  {msg.subject || '—'}
                </td>
                {messages.some(m => m.status) && (
                  <td className="px-4 py-3">
                    <StatusBadge status={msg.status} />
                  </td>
                )}
                {messages.some(m => m.lastEventAt) && (
                  <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">
                    {formatDate(msg.lastEventAt)}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pagination && (pagination.page > 1 || pagination.hasNextPage) && (
        <div className="px-5 py-3 border-t border-gray-100 flex items-center justify-between">
          <button
            onClick={() => onPageChange(pagination.page - 1)}
            disabled={pagination.page <= 1}
            className="flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900 disabled:text-gray-300 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft size={16} /> Previous
          </button>
          <button
            onClick={() => onPageChange(pagination.page + 1)}
            disabled={!pagination.hasNextPage}
            className="flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900 disabled:text-gray-300 disabled:cursor-not-allowed transition-colors"
          >
            Next <ChevronRight size={16} />
          </button>
        </div>
      )}
    </div>
  )
}
