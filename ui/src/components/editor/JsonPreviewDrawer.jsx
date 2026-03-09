import { X } from 'lucide-react'
import { serializeRules } from '../../utils/rulesSerializer'

export default function JsonPreviewDrawer({ state, onClose }) {
  const rules = serializeRules(state)
  const json  = JSON.stringify(rules, null, 2)

  function handleCopy() {
    navigator.clipboard.writeText(json).catch(() => {})
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />

      {/* Drawer */}
      <div className="relative w-[520px] max-w-full h-full bg-white shadow-xl flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 bg-gray-50">
          <span className="font-semibold text-gray-800 text-sm">rules.json Preview</span>
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="text-xs px-2 py-1 rounded border border-gray-300 text-gray-600 hover:bg-gray-100 transition-colors"
            >
              Copy
            </button>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-700 p-1 rounded hover:bg-gray-100">
              <X size={18} />
            </button>
          </div>
        </div>

        <pre className="flex-1 overflow-auto p-4 text-xs text-gray-800 font-mono leading-relaxed bg-gray-950 text-green-300">
          {json}
        </pre>
      </div>
    </div>
  )
}
