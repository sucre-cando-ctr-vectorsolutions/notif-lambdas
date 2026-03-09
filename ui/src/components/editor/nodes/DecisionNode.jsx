import { Handle, Position } from '@xyflow/react'

const CAUSE_COLORS = {
  COMPLAINT:       'bg-orange-100 text-orange-800',
  SUPPRESSED:      'bg-gray-100 text-gray-700',
  BOUNCE_HARD:     'bg-red-100 text-red-800',
  BOUNCE_SOFT:     'bg-orange-100 text-orange-700',
  REJECT_POLICY:   'bg-red-100 text-red-900',
  DELIVERED:       'bg-green-100 text-green-800',
  THROTTLED:       'bg-yellow-100 text-yellow-800',
  SENDER_CONFIG:   'bg-purple-100 text-purple-800',
  TRANSIENT_NETWORK: 'bg-sky-100 text-sky-800',
  UNKNOWN:         'bg-gray-200 text-gray-600',
}

export default function DecisionNode({ data, selected }) {
  const causeClass = CAUSE_COLORS[data.cause] || 'bg-gray-100 text-gray-600'

  return (
    <div className={`bg-white border-2 rounded-lg shadow-sm w-56 text-xs transition-shadow ${
      selected ? 'border-blue-500 shadow-blue-100 shadow-md' : 'border-blue-300'
    } ${data.isEntry ? 'ring-2 ring-green-400 ring-offset-1' : ''}`}>
      <Handle type="target" position={Position.Top} id="target" className="!bg-gray-400" />

      <div className="bg-blue-50 border-b border-blue-200 px-2 py-1 rounded-t-lg flex items-center justify-between">
        <span className="font-mono font-bold text-blue-700 truncate text-[10px]">{data.id}</span>
        {data.isEntry && (
          <span className="ml-1 px-1 py-0.5 text-[9px] font-bold bg-green-500 text-white rounded">ENTRY</span>
        )}
      </div>

      <div className="px-2 py-1.5 space-y-1">
        {data.description && (
          <p className="text-gray-500 leading-tight truncate" title={data.description}>{data.description}</p>
        )}
        <div className="flex items-center gap-1 flex-wrap">
          {data.cause && (
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${causeClass}`}>{data.cause}</span>
          )}
          <span className="px-1.5 py-0.5 rounded text-[10px] bg-blue-50 text-blue-600 border border-blue-200">
            {data.matchMode}
          </span>
        </div>
        {data.eventFilter?.length > 0 && (
          <p className="text-gray-400 text-[10px] truncate">filter: {data.eventFilter.join(', ')}</p>
        )}
      </div>

      <Handle type="source" position={Position.Bottom} id="next" className="!bg-gray-400" />
    </div>
  )
}
