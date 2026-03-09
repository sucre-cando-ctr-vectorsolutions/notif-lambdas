import { GitBranch, Circle, Share2 } from 'lucide-react'

const NODE_DEFS = [
  {
    type:        'decision',
    label:       'Decision node',
    description: 'Main chain — cause + next',
    icon:        Circle,
    colorCls:    'border-blue-300 bg-blue-50 text-blue-700',
    defaultData: {
      id: '', description: '', cause: '', matchMode: 'any',
      eventFilter: [], conditions: [], next: null, onMatch: null, onNoMatch: null,
      nodeKind: 'main', isEntry: false,
    },
  },
  {
    type:        'branch',
    label:       'Branch node',
    description: 'Main chain — onMatch / onNoMatch routing',
    icon:        GitBranch,
    colorCls:    'border-purple-300 bg-purple-50 text-purple-700',
    defaultData: {
      id: '', description: '', cause: '', matchMode: 'any',
      eventFilter: [], conditions: [], next: null, onMatch: null, onNoMatch: null,
      nodeKind: 'main', isEntry: false,
    },
  },
  {
    type:        'contributing',
    label:       'Contributing node',
    description: 'Independent pass — adds context',
    icon:        Share2,
    colorCls:    'border-teal-300 bg-teal-50 text-teal-700 border-dashed',
    defaultData: {
      id: '', description: '', cause: '', matchMode: 'any',
      eventFilter: [], conditions: [], nodeKind: 'contributing', isEntry: false,
    },
  },
]

export default function LeftSidebar({ entryNode, allNodeIds, onAddNode, onSetEntryNode }) {
  function handleDragStart(e, def) {
    e.dataTransfer.setData('application/x-node-type', JSON.stringify(def))
    e.dataTransfer.effectAllowed = 'copy'
  }

  function handleAddNode(def) {
    const id = `${def.type.toUpperCase()}_${Date.now()}`
    onAddNode({
      id,
      type: def.type,
      position: { x: 200, y: 200 },
      data: { ...def.defaultData, id },
    })
  }

  return (
    <div className="w-56 bg-white border-r border-gray-200 flex flex-col overflow-y-auto">
      <div className="px-3 py-3 border-b border-gray-100">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Node Palette</p>
        <p className="text-[10px] text-gray-400">Drag onto canvas or click +</p>
      </div>

      <div className="p-3 space-y-2 flex-1">
        {NODE_DEFS.map(def => {
          const Icon = def.icon
          return (
            <div
              key={def.type}
              draggable
              onDragStart={e => handleDragStart(e, def)}
              className={`border rounded-lg p-2.5 cursor-grab active:cursor-grabbing select-none ${def.colorCls} transition-opacity hover:opacity-90`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Icon size={13} />
                  <span className="text-xs font-semibold">{def.label}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleAddNode(def)}
                  className="text-[11px] font-bold px-1.5 py-0.5 rounded hover:bg-black/10 transition-colors"
                  title={`Add ${def.label}`}
                >
                  +
                </button>
              </div>
              <p className="text-[10px] mt-0.5 opacity-70">{def.description}</p>
            </div>
          )
        })}
      </div>

      {/* Entry node selector */}
      <div className="border-t border-gray-100 p-3">
        <label className="block text-[10px] font-semibold text-gray-500 uppercase tracking-wide mb-1">
          Entry node
        </label>
        <select
          value={entryNode}
          onChange={e => onSetEntryNode(e.target.value)}
          className="w-full border border-gray-300 rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white"
        >
          <option value="">— select —</option>
          {allNodeIds.filter(id => {
            // Only show main-chain node IDs
            return true
          }).map(id => (
            <option key={id} value={id}>{id}</option>
          ))}
        </select>
        {entryNode && (
          <p className="text-[10px] text-green-600 mt-1 font-medium">✓ {entryNode}</p>
        )}
      </div>
    </div>
  )
}
