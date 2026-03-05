import { X, AlertTriangle, CheckCircle, Clock, XCircle, AlertCircle, Mail } from 'lucide-react'

const EVENT_ICONS = {
  DELIVERY:      { icon: CheckCircle,   color: 'text-green-500',  bg: 'bg-green-50',  ring: 'ring-green-200' },
  SUBMITTED:     { icon: Mail,          color: 'text-blue-500',   bg: 'bg-blue-50',   ring: 'ring-blue-200' },
  INTRANSIT:     { icon: Clock,         color: 'text-sky-500',    bg: 'bg-sky-50',    ring: 'ring-sky-200' },
  BOUNCE:        { icon: XCircle,       color: 'text-red-500',    bg: 'bg-red-50',    ring: 'ring-red-200' },
  COMPLAINT:     { icon: AlertTriangle, color: 'text-orange-500', bg: 'bg-orange-50', ring: 'ring-orange-200' },
  DELIVERYDELAY: { icon: Clock,         color: 'text-yellow-500', bg: 'bg-yellow-50', ring: 'ring-yellow-200' },
  REJECT:        { icon: XCircle,       color: 'text-red-700',    bg: 'bg-red-100',   ring: 'ring-red-300' },
  SUPPRESSED:    { icon: AlertCircle,   color: 'text-gray-500',   bg: 'bg-gray-50',   ring: 'ring-gray-200' },
  ERROR:         { icon: AlertCircle,   color: 'text-rose-500',   bg: 'bg-rose-50',   ring: 'ring-rose-200' },
}

const CAUSE_COLORS = {
  BOUNCE_HARD:        'bg-red-100 text-red-800 border-red-200',
  BOUNCE_SOFT:        'bg-orange-100 text-orange-800 border-orange-200',
  COMPLAINT:          'bg-orange-100 text-orange-800 border-orange-200',
  REJECT:             'bg-red-100 text-red-800 border-red-200',
  SUPPRESSED:         'bg-gray-100 text-gray-800 border-gray-200',
  DELIVERYDELAY:      'bg-yellow-100 text-yellow-800 border-yellow-200',
  ERROR:              'bg-rose-100 text-rose-800 border-rose-200',
  DELIVERED:          'bg-green-100 text-green-800 border-green-200',
  NO_TERMINAL_EVENT:  'bg-blue-100 text-blue-800 border-blue-200',
}

function formatDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  })
}

function EventNode({ item, isLast }) {
  const eventType = item.event?.eventType || 'UNKNOWN'
  const cfg = EVENT_ICONS[eventType] || { icon: AlertCircle, color: 'text-gray-400', bg: 'bg-gray-50', ring: 'ring-gray-200' }
  const Icon = cfg.icon

  return (
    <div className="flex gap-3">
      <div className="flex flex-col items-center">
        <div className={`flex items-center justify-center w-8 h-8 rounded-full ring-2 ${cfg.ring} ${cfg.bg} flex-shrink-0`}>
          <Icon size={16} className={cfg.color} />
        </div>
        {!isLast && <div className="w-px flex-1 bg-gray-200 mt-1" />}
      </div>

      <div className="pb-4 flex-1">
        <div className="flex items-start justify-between gap-2">
          <span className="font-semibold text-sm text-gray-800">{eventType}</span>
          <span className="text-xs text-gray-400 whitespace-nowrap">{formatDate(item.event?.eventTime)}</span>
        </div>
        {item.event?.bounceType && (
          <p className="text-xs text-gray-600 mt-0.5">
            Bounce type: <span className="font-medium">{item.event.bounceType}</span>
            {item.event.bounceStatusCode && ` · Code: ${item.event.bounceStatusCode}`}
          </p>
        )}
        {item.event?.bounceDiagnosticCode && (
          <p className="text-xs text-gray-500 mt-0.5 font-mono bg-gray-50 rounded px-2 py-0.5 truncate">
            {item.event.bounceDiagnosticCode}
          </p>
        )}
        {item.event?.applicationId && (
          <p className="text-xs text-gray-400 mt-0.5">App ID: {item.event.applicationId}</p>
        )}
      </div>
    </div>
  )
}

function DetailRow({ label, value, mono }) {
  return (
    <div>
      <span className="text-xs text-gray-400 block">{label}</span>
      <span className={`text-xs text-gray-800 break-all ${mono ? 'font-mono' : 'font-medium'}`}>
        {value || '—'}
      </span>
    </div>
  )
}

export default function TimelinePanel({ data, loading, error, onClose }) {
  if (!data && !loading && !error) return null

  // API returns top-level key "message" (not "emailMessage")
  const msg = data?.message
  const classification = data?.overallClassification
  const causeStyle = CAUSE_COLORS[classification?.terminalCause] || 'bg-gray-100 text-gray-800 border-gray-200'

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 bg-gray-50">
        <h3 className="font-semibold text-gray-800 text-sm">Message Timeline</h3>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-700 transition-colors rounded-lg p-1 hover:bg-gray-100">
          <X size={18} />
        </button>
      </div>

      {loading && (
        <div className="p-8 flex flex-col items-center text-gray-400">
          <span className="animate-spin h-6 w-6 border-2 border-blue-500 border-t-transparent rounded-full mb-3" />
          <p className="text-sm">Loading timeline…</p>
        </div>
      )}

      {error && (
        <div className="p-6">
          <div className="flex items-center gap-2 text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm">
            <AlertCircle size={16} className="flex-shrink-0" />
            {error}
          </div>
        </div>
      )}

      {data && !loading && (
        <div className="p-5 space-y-5 timeline-scroll overflow-y-auto max-h-[70vh]">
          {/* Message details — API uses "recipient" not "recipientAddress" */}
          {msg && (
            <div className="bg-gray-50 rounded-lg p-4 space-y-1.5 text-sm">
              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                <DetailRow label="Message ID"  value={msg.emailMessageId} mono />
                <DetailRow label="Tenant"      value={msg.externalTenantId} />
                <DetailRow label="Recipient"   value={msg.recipient} />
                <DetailRow label="User ID"     value={msg.externalUserId} />
                <DetailRow label="Subject"     value={msg.subject} />
                <DetailRow label="App ID"      value={msg.applicationId} />
              </div>
            </div>
          )}

          {/* Overall classification */}
          {classification && (
            <div className={`border rounded-lg p-4 space-y-2 ${causeStyle}`}>
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm">{classification.terminalCause}</span>
                <div className="flex items-center gap-2">
                  {classification.taxonomyVersion && (
                    <span className="text-xs bg-black/10 rounded px-1.5 py-0.5 font-mono opacity-75">
                      {classification.taxonomyVersion}
                    </span>
                  )}
                  <span className="text-xs opacity-75">
                    Confidence: {Math.round((classification.confidence || 0) * 100)}%
                  </span>
                </div>
              </div>
              <p className="text-xs leading-relaxed opacity-90">{classification.explanation}</p>

              {classification.rawDiagnostic && (
                <p className="text-xs font-mono bg-black/5 rounded px-2 py-1 break-all">
                  {classification.rawDiagnostic}
                </p>
              )}

              {classification.nextSteps?.length > 0 && (
                <div className="pt-1">
                  <p className="text-xs font-semibold mb-1 opacity-75">Recommended next steps:</p>
                  <ul className="text-xs space-y-0.5 list-disc list-inside opacity-90">
                    {classification.nextSteps.map((step, i) => <li key={i}>{step}</li>)}
                  </ul>
                </div>
              )}

              {classification.classificationBasis && (
                <p className="text-xs opacity-60 pt-1">Basis: {classification.classificationBasis}</p>
              )}
            </div>
          )}

          {/* Event timeline */}
          {data.timeline?.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Events</h4>
              {data.timeline.map((item, i) => (
                <EventNode
                  key={item.event?.emailDeliveryEventId || i}
                  item={item}
                  isLast={i === data.timeline.length - 1}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
