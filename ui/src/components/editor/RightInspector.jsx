import ConditionsEditor from './ConditionsEditor'
import { TERMINAL_CAUSES, MATCH_MODES, EVENT_TYPES } from '../../utils/causeOptions'

const inputCls  = 'w-full border border-gray-300 rounded px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white'
const labelCls  = 'block text-[10px] font-semibold text-gray-500 uppercase tracking-wide mb-1'
const sectionCls = 'space-y-3'

function Field({ label, children }) {
  return (
    <div>
      <label className={labelCls}>{label}</label>
      {children}
    </div>
  )
}

export default function RightInspector({ selectedNode, selectedEdge, allNodeIds, onUpdateNode }) {
  if (!selectedNode && !selectedEdge) {
    return (
      <div className="w-72 bg-white border-l border-gray-200 flex items-center justify-center">
        <p className="text-xs text-gray-400 text-center px-4">
          Click a node or edge to inspect and edit it
        </p>
      </div>
    )
  }

  if (selectedEdge) {
    return (
      <div className="w-72 bg-white border-l border-gray-200 p-4">
        <p className="text-xs font-semibold text-gray-700 mb-3">Edge</p>
        <div className="space-y-2 text-xs text-gray-600">
          <div><span className="text-gray-400">Source:</span> <span className="font-mono">{selectedEdge.source}</span></div>
          <div><span className="text-gray-400">Target:</span> <span className="font-mono">{selectedEdge.target}</span></div>
          <div>
            <span className="text-gray-400">Type:</span>{' '}
            <span className={`font-medium ${
              selectedEdge.data?.edgeType === 'onMatch'   ? 'text-green-600'  :
              selectedEdge.data?.edgeType === 'onNoMatch' ? 'text-orange-600' :
              'text-gray-600'
            }`}>
              {selectedEdge.data?.edgeType || 'next'}
            </span>
          </div>
        </div>
      </div>
    )
  }

  const d = selectedNode.data
  const isContrib = d.nodeKind === 'contributing'

  function update(field, value) {
    onUpdateNode(selectedNode.id, { [field]: value })
  }

  function toggleEventFilter(et) {
    const current = d.eventFilter || []
    const next = current.includes(et) ? current.filter(x => x !== et) : [...current, et]
    update('eventFilter', next)
  }

  return (
    <div className="w-72 bg-white border-l border-gray-200 overflow-y-auto">
      <div className="px-4 py-3 border-b border-gray-100 bg-gray-50">
        <p className="text-xs font-semibold text-gray-700">
          {isContrib ? 'Contributing Node' : 'Decision Node'}
        </p>
        <p className="text-[10px] text-gray-400 font-mono mt-0.5">{d.id}</p>
      </div>

      <div className="p-4 space-y-4">
        <div className={sectionCls}>
          {/* ID */}
          <Field label="ID">
            <input
              type="text"
              value={d.id}
              onChange={e => update('id', e.target.value)}
              className={inputCls}
              placeholder="NODE_ID"
            />
          </Field>

          {/* Description */}
          <Field label="Description">
            <input
              type="text"
              value={d.description}
              onChange={e => update('description', e.target.value)}
              className={inputCls}
              placeholder="Human-readable description"
            />
          </Field>

          {/* Cause */}
          <Field label="Cause">
            <select value={d.cause} onChange={e => update('cause', e.target.value)} className={inputCls}>
              <option value="">— select cause —</option>
              {TERMINAL_CAUSES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>

          {/* matchMode */}
          <Field label="Match mode">
            <div className="flex gap-2">
              {MATCH_MODES.map(m => (
                <label key={m} className="flex items-center gap-1 cursor-pointer text-xs text-gray-700">
                  <input
                    type="radio"
                    checked={d.matchMode === m}
                    onChange={() => update('matchMode', m)}
                    className="text-blue-600"
                  />
                  {m}
                </label>
              ))}
            </div>
          </Field>

          {/* eventFilter */}
          <Field label="Event filter">
            <div className="flex flex-wrap gap-x-3 gap-y-1 mt-0.5">
              {EVENT_TYPES.map(et => (
                <label key={et} className="flex items-center gap-1 cursor-pointer text-[11px] text-gray-700">
                  <input
                    type="checkbox"
                    checked={(d.eventFilter || []).includes(et)}
                    onChange={() => toggleEventFilter(et)}
                    className="rounded border-gray-300 text-blue-600"
                  />
                  {et}
                </label>
              ))}
            </div>
          </Field>
        </div>

        {/* Routing — main chain only */}
        {!isContrib && (
          <div className={sectionCls}>
            <p className={labelCls + ' border-t border-gray-100 pt-3'}>Routing</p>

            <Field label="Next (no match fallback)">
              <select value={d.next || ''} onChange={e => update('next', e.target.value || null)} className={inputCls}>
                <option value="">— terminal (stop) —</option>
                {allNodeIds.filter(id => id !== selectedNode.id).map(id => (
                  <option key={id} value={id}>{id}</option>
                ))}
              </select>
            </Field>

            <Field label="On match (override)">
              <select value={d.onMatch || ''} onChange={e => update('onMatch', e.target.value || null)} className={inputCls}>
                <option value="">— use next —</option>
                {allNodeIds.filter(id => id !== selectedNode.id).map(id => (
                  <option key={id} value={id}>{id}</option>
                ))}
              </select>
            </Field>

            <Field label="On no-match (override)">
              <select value={d.onNoMatch || ''} onChange={e => update('onNoMatch', e.target.value || null)} className={inputCls}>
                <option value="">— use next —</option>
                {allNodeIds.filter(id => id !== selectedNode.id).map(id => (
                  <option key={id} value={id}>{id}</option>
                ))}
              </select>
            </Field>
          </div>
        )}

        {/* Conditions */}
        <div>
          <p className={labelCls + ' border-t border-gray-100 pt-3'}>Conditions (AND)</p>
          <ConditionsEditor
            conditions={d.conditions || []}
            onChange={conds => update('conditions', conds)}
          />
        </div>
      </div>
    </div>
  )
}
