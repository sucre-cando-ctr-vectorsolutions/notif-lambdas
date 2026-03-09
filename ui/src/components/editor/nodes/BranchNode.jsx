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

export default function BranchNode({ data, selected }) {
  const causeClass = CAUSE_COLORS[data.cause] || 'bg-gray-100 text-gray-600'

  return (
    <div className={`bg-white border-2 rounded-lg shadow-sm w-56 text-xs transition-shadow ${
      selected ? 'border-purple-500 shadow-purple-100 shadow-md' : 'border-purple-300'
    } ${data.isEntry ? 'ring-2 ring-green-400 ring-offset-1' : ''}`}>
      <Handle type="target" position={Position.Top} id="target" className="!bg-gray-400" />

      <div className="bg-purple-50 border-b border-purple-200 px-2 py-1 rounded-t-lg flex items-center justify-between">
        <span className="font-mono font-bold text-purple-700 truncate text-[10px]">{data.id}</span>
        <div className="flex items-center gap-1">
          {data.isEntry && (
            <span className="px-1 py-0.5 text-[9px] font-bold bg-green-500 text-white rounded">ENTRY</span>
          )}
          <span className="px-1 py-0.5 text-[9px] bg-purple-200 text-purple-700 rounded font-semibold">BRANCH</span>
        </div>
      </div>

      <div className="px-2 py-1.5 space-y-1">
        {data.description && (
          <p className="text-gray-500 leading-tight truncate" title={data.description}>{data.description}</p>
        )}
        <div className="flex items-center gap-1 flex-wrap">
          {data.cause && (
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${causeClass}`}>{data.cause}</span>
          )}
          <span className="px-1.5 py-0.5 rounded text-[10px] bg-purple-50 text-purple-600 border border-purple-200">
            {data.matchMode}
          </span>
        </div>
        {data.eventFilter?.length > 0 && (
          <p className="text-gray-400 text-[10px] truncate">filter: {data.eventFilter.join(', ')}</p>
        )}
        {/* Branch routing hints */}
        <div className="flex justify-between text-[9px] text-gray-400 pt-0.5">
          <span className="text-green-600">✓ {data.onMatch || '—'}</span>
          <span className="text-orange-500">✗ {data.onNoMatch || data.next || '—'}</span>
        </div>
      </div>

      {/* Three source handles: next (bottom-center), onMatch (bottom-left), onNoMatch (bottom-right) */}
      <Handle type="source" position={Position.Bottom} id="next"      style={{ left: '50%' }}  className="!bg-gray-400" />
      <Handle type="source" position={Position.Bottom} id="onMatch"   style={{ left: '25%' }}  className="!bg-green-500" />
      <Handle type="source" position={Position.Bottom} id="onNoMatch" style={{ left: '75%' }}  className="!bg-orange-400" />
    </div>
  )
}
