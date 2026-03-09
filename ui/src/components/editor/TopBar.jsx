import { Save, Upload, Layout, CheckCircle, Undo2, Redo2, Code2, AlertCircle } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function TopBar({
  rulesVersion,
  isDirty,
  validationErrors,
  canUndo,
  canRedo,
  saving,
  onLoad,
  onSave,
  onAutoLayout,
  onValidate,
  onUndo,
  onRedo,
  onToggleJsonPreview,
  showJsonPreview,
}) {
  const btnBase = 'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors border'
  const btnGray = `${btnBase} border-gray-300 text-gray-700 hover:bg-gray-100 bg-white`
  const btnBlue = `${btnBase} border-blue-600 bg-blue-600 text-white hover:bg-blue-700`
  const btnIcon = 'p-1.5 rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-100 bg-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed'

  return (
    <div className="flex items-center justify-between px-4 py-2.5 bg-white border-b border-gray-200 shadow-sm">
      <div className="flex items-center gap-3">
        <Link to="/" className="text-gray-400 hover:text-gray-700 text-sm transition-colors">← Lookup</Link>
        <div className="w-px h-5 bg-gray-200" />
        <span className="text-base font-bold text-gray-800">Taxonomy Rule Editor</span>
        {rulesVersion && (
          <span className="px-2 py-0.5 text-xs bg-gray-100 text-gray-500 rounded font-mono border border-gray-200">
            {rulesVersion}
          </span>
        )}
        {isDirty && (
          <span className="px-2 py-0.5 text-xs bg-amber-100 text-amber-700 rounded border border-amber-200 font-medium">
            Unsaved changes
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        {/* Validation errors badge */}
        {validationErrors.length > 0 && (
          <button
            onClick={onValidate}
            className="flex items-center gap-1 px-2 py-1 text-xs rounded border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 transition-colors"
          >
            <AlertCircle size={13} />
            {validationErrors.length} error{validationErrors.length !== 1 ? 's' : ''}
          </button>
        )}

        <button
          onClick={onUndo}
          disabled={!canUndo}
          className={btnIcon}
          title="Undo (Ctrl+Z)"
        >
          <Undo2 size={15} />
        </button>
        <button
          onClick={onRedo}
          disabled={!canRedo}
          className={btnIcon}
          title="Redo (Ctrl+Y)"
        >
          <Redo2 size={15} />
        </button>

        <div className="w-px h-5 bg-gray-200" />

        <button onClick={onLoad} className={btnGray}>
          <Upload size={15} />
          Load
        </button>

        <button onClick={onAutoLayout} className={btnGray}>
          <Layout size={15} />
          Auto-layout
        </button>

        <button
          onClick={onToggleJsonPreview}
          className={`${btnGray} ${showJsonPreview ? 'bg-gray-100' : ''}`}
        >
          <Code2 size={15} />
          JSON
        </button>

        <button
          onClick={onValidate}
          className={btnGray}
        >
          <CheckCircle size={15} />
          Validate
        </button>

        <button
          onClick={onSave}
          disabled={saving}
          className={btnBlue}
        >
          {saving
            ? <span className="animate-spin h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full" />
            : <Save size={15} />
          }
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  )
}
