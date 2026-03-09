import { Plus, Trash2 } from 'lucide-react'
import { PREDICATE_OPS, CONDITION_FIELDS } from '../../utils/causeOptions'

const inputCls = 'w-full border border-gray-300 rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white'
const selectCls = inputCls

function arrayToString(value) {
  if (Array.isArray(value)) return value.join(', ')
  return value || ''
}

function stringToArray(str) {
  return str.split(',').map(s => s.trim()).filter(Boolean)
}

export default function ConditionsEditor({ conditions, onChange }) {
  function updateCondition(index, field, value) {
    const next = conditions.map((c, i) => {
      if (i !== index) return c
      const updated = { ...c, [field]: value }
      // When op changes to/from array ops, normalise value
      if (field === 'op') {
        if ((value === 'in' || value === 'notIn') && !Array.isArray(c.value)) {
          updated.value = c.value ? [c.value] : []
        } else if (value !== 'in' && value !== 'notIn' && Array.isArray(c.value)) {
          updated.value = c.value.join(', ')
        }
      }
      return updated
    })
    onChange(next)
  }

  function addCondition() {
    onChange([...conditions, { field: 'type', op: 'equals', value: '' }])
  }

  function removeCondition(index) {
    onChange(conditions.filter((_, i) => i !== index))
  }

  const isArrayOp = op => op === 'in' || op === 'notIn'
  const isNoValueOp = op => op === 'exists' || op === 'notExists'

  return (
    <div className="space-y-2">
      {conditions.length === 0 && (
        <p className="text-xs text-gray-400 italic">No conditions — node always matches</p>
      )}

      {conditions.map((cond, i) => (
        <div key={i} className="bg-gray-50 rounded-lg p-2 space-y-1.5 border border-gray-200">
          <div className="flex gap-1.5">
            {/* Field */}
            <div className="flex-1">
              <label className="block text-[10px] font-medium text-gray-500 mb-0.5">Field</label>
              <select
                value={cond.field}
                onChange={e => updateCondition(i, 'field', e.target.value)}
                className={selectCls}
              >
                {CONDITION_FIELDS.map(f => <option key={f} value={f}>{f}</option>)}
                {!CONDITION_FIELDS.includes(cond.field) && cond.field && (
                  <option value={cond.field}>{cond.field}</option>
                )}
              </select>
            </div>

            {/* Op */}
            <div className="flex-1">
              <label className="block text-[10px] font-medium text-gray-500 mb-0.5">Op</label>
              <select
                value={cond.op}
                onChange={e => updateCondition(i, 'op', e.target.value)}
                className={selectCls}
              >
                {PREDICATE_OPS.map(op => <option key={op} value={op}>{op}</option>)}
              </select>
            </div>

            <button
              type="button"
              onClick={() => removeCondition(i)}
              className="mt-4 p-1 text-gray-400 hover:text-red-500 transition-colors"
            >
              <Trash2 size={13} />
            </button>
          </div>

          {/* Value */}
          {!isNoValueOp(cond.op) && (
            <div>
              <label className="block text-[10px] font-medium text-gray-500 mb-0.5">
                Value {isArrayOp(cond.op) && <span className="text-gray-400">(comma-separated)</span>}
              </label>
              <input
                type="text"
                value={isArrayOp(cond.op) ? arrayToString(cond.value) : (cond.value || '')}
                onChange={e => updateCondition(
                  i, 'value',
                  isArrayOp(cond.op) ? stringToArray(e.target.value) : e.target.value
                )}
                placeholder={isArrayOp(cond.op) ? 'VAL1, VAL2, ...' : 'value'}
                className={inputCls}
              />
            </div>
          )}
        </div>
      ))}

      <button
        type="button"
        onClick={addCondition}
        className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 transition-colors font-medium"
      >
        <Plus size={13} /> Add condition
      </button>
    </div>
  )
}
