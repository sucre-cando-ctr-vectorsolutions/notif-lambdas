import { Handle, Position } from '@xyflow/react'

const CAUSE_COLORS = {
  COMPLAINT:        'bg-orange-100 text-orange-800',
  SUPPRESSED:       'bg-gray-100 text-gray-700',
  BOUNCE_HARD:      'bg-red-100 text-red-800',
  BOUNCE_SOFT:      'bg-orange-100 text-orange-700',
  REJECT_POLICY:    'bg-red-100 text-red-900',
  DELIVERED:        'bg-green-100 text-green-800',
  THROTTLED:        'bg-yellow-100 text-yellow-800',
  SENDER_CONFIG:    'bg-purple-100 text-purple-800',
  TRANSIENT_NETWORK:'bg-sky-100 text-sky-800',
  UNKNOWN:          'bg-gray-200 text-gray-600',
}

export default function ContributingNode({ data, selected }) {
  const causeClass = CAUSE_COLORS[data.cause] || 'bg-gray-100 text-gray-600'

  return (
    <div className={`bg-white border-2 border-dashed rounded-lg shadow-sm w-56 text-xs transition-shadow ${
      selected ? 'border-teal-500 shadow-teal-100 shadow-md' : 'border-teal-400'
    }`}>
      <div className="bg-teal-50 border-b border-teal-200 border-dashed px-2 py-1 rounded-t-lg flex items-center justify-between">
        <span className="font-mono font-bold text-teal-700 truncate text-[10px]">{data.id}</span>
        <span className="px-1 py-0.5 text-[9px] bg-teal-200 text-teal-700 rounded font-semibold">CONTRIB</span>
      </div>

      <div className="px-2 py-1.5 space-y-1">
        {data.description && (
          <p className="text-gray-500 leading-tight truncate" title={data.description}>{data.description}</p>
        )}
        <div className="flex items-center gap-1 flex-wrap">
          {data.cause && (
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${causeClass}`}>{data.cause}</span>
          )}
          <span className="px-1.5 py-0.5 rounded text-[10px] bg-teal-50 text-teal-600 border border-teal-200">
            {data.matchMode}
          </span>
        </div>
        {data.eventFilter?.length > 0 && (
          <p className="text-gray-400 text-[10px] truncate">filter: {data.eventFilter.join(', ')}</p>
        )}
      </div>

      {/* Contributing nodes have no routing handles — they don't connect to the main chain */}
      <Handle type="target" position={Position.Top} id="target" className="!bg-teal-400 !opacity-0 !pointer-events-none" />
    </div>
  )
}
