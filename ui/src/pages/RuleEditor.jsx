import { useReducer, useCallback, useEffect, useState, createContext, useContext } from 'react'
import { ReactFlowProvider, applyNodeChanges, applyEdgeChanges } from '@xyflow/react'

import TopBar            from '../components/editor/TopBar'
import LeftSidebar       from '../components/editor/LeftSidebar'
import GraphCanvas       from '../components/editor/GraphCanvas'
import RightInspector    from '../components/editor/RightInspector'
import JsonPreviewDrawer from '../components/editor/JsonPreviewDrawer'

import rulesApiService   from '../services/rulesApiService'
import { parseRules }    from '../utils/rulesParser'
import { serializeRules } from '../utils/rulesSerializer'
import { autoLayout }    from '../utils/dagLayout'

// ─── Editor Context ───────────────────────────────────────────────────────────

const EditorContext = createContext(null)
export function useEditor() { return useContext(EditorContext) }

// ─── Validation ───────────────────────────────────────────────────────────────

export function validateState(state) {
  const errors = []
  const allIds = new Set(state.nodes.map(n => n.id))

  if (!state.entryNode) {
    errors.push('No entry node selected')
  } else if (!allIds.has(state.entryNode)) {
    errors.push(`Entry node "${state.entryNode}" does not exist`)
  }

  const seen = new Set()
  for (const node of state.nodes) {
    if (!node.id) { errors.push('A node has an empty ID'); continue }
    if (seen.has(node.id)) errors.push(`Duplicate node ID: "${node.id}"`)
    seen.add(node.id)
  }

  for (const edge of state.edges) {
    if (!allIds.has(edge.target)) {
      errors.push(`Edge target "${edge.target}" does not exist`)
    }
  }

  for (const node of state.nodes.filter(n => n.data.nodeKind !== 'contributing')) {
    if (!node.data.cause) errors.push(`Node "${node.id}" has no cause set`)
  }

  return errors
}

// ─── History helpers ──────────────────────────────────────────────────────────

function snapshot(s) {
  return { nodes: s.nodes, edges: s.edges, entryNode: s.entryNode }
}

function pushHistory(state, patch) {
  const next  = { ...state, ...patch, isDirty: true }
  const snap  = snapshot(next)
  const raw   = [...state.history.slice(0, state.historyIndex + 1), snap]
  const hist  = raw.slice(-50)
  return { ...next, history: hist, historyIndex: hist.length - 1 }
}

// ─── Reducer ──────────────────────────────────────────────────────────────────

export const initialState = {
  rulesVersion:     'v2',
  entryNode:        '',
  nodes:            [],
  edges:            [],
  selectedNodeId:   null,
  selectedEdgeId:   null,
  isDirty:          false,
  validationErrors: [],
  history:          [],
  historyIndex:     -1,
}

export function editorReducer(state, action) {
  switch (action.type) {

    case 'LOAD': {
      const { nodes, edges } = parseRules(action.rules)
      const entry = action.rules.entryNode || ''
      // Mark entry node
      const markedNodes = nodes.map(n => ({ ...n, data: { ...n.data, isEntry: n.id === entry } }))
      const snap = { nodes: markedNodes, edges, entryNode: entry }
      return {
        ...initialState,
        rulesVersion:     action.rules.version || 'v2',
        entryNode:        entry,
        nodes:            markedNodes,
        edges,
        isDirty:          false,
        validationErrors: [],
        history:          [snap],
        historyIndex:     0,
      }
    }

    case 'APPLY_NODE_CHANGES': {
      const nodes = applyNodeChanges(action.changes, state.nodes)
      const isPositionOnly = action.changes.every(c => c.type === 'position' || c.type === 'dimensions')
      // Don't spam history for every drag frame — only push on structural changes
      if (isPositionOnly) return { ...state, nodes, isDirty: true }
      return pushHistory(state, { nodes })
    }

    case 'APPLY_EDGE_CHANGES': {
      const edges = applyEdgeChanges(action.changes, state.edges)
      return pushHistory(state, { edges })
    }

    case 'ADD_EDGE': {
      // Enforce single edge per source handle
      const filtered = state.edges.filter(e =>
        !(e.source === action.edge.source && e.sourceHandle === action.edge.sourceHandle)
      )
      return pushHistory(state, { edges: [...filtered, action.edge] })
    }

    case 'ADD_NODE': {
      return pushHistory(state, { nodes: [...state.nodes, action.node] })
    }

    case 'UPDATE_NODE_DATA': {
      const { nodeId, data } = action
      const newId = data.id !== undefined ? data.id : nodeId
      const nodes = state.nodes.map(n => {
        if (n.id !== nodeId) return n
        const newData = { ...n.data, ...data, id: newId }
        const type = n.data.nodeKind === 'contributing'
          ? 'contributing'
          : (newData.onMatch || newData.onNoMatch) ? 'branch' : 'decision'
        return { ...n, id: newId, type, data: newData }
      })
      // Remap edges if ID changed
      const edges = newId !== nodeId
        ? state.edges.map(e => ({
          ...e,
          source: e.source === nodeId ? newId : e.source,
          target: e.target === nodeId ? newId : e.target,
          id:     e.id.replace(new RegExp(`(^e-|-)${nodeId}(-|$)`), (m, p, s) => `${p}${newId}${s}`),
        }))
        : state.edges
      const entryNode = state.entryNode === nodeId ? newId : state.entryNode
      return pushHistory(state, { nodes, edges, entryNode })
    }

    case 'SET_ENTRY_NODE': {
      const nodes = state.nodes.map(n => ({
        ...n,
        data: { ...n.data, isEntry: n.id === action.nodeId },
      }))
      return pushHistory(state, { entryNode: action.nodeId, nodes })
    }

    case 'SET_SELECTION':
      return {
        ...state,
        selectedNodeId: action.nodeId || null,
        selectedEdgeId: action.edgeId || null,
      }

    case 'DELETE_SELECTED': {
      if (state.selectedNodeId) {
        const id    = state.selectedNodeId
        const nodes = state.nodes.filter(n => n.id !== id)
        const edges = state.edges.filter(e => e.source !== id && e.target !== id)
        return pushHistory({ ...state, selectedNodeId: null }, { nodes, edges })
      }
      if (state.selectedEdgeId) {
        const edges = state.edges.filter(e => e.id !== state.selectedEdgeId)
        return pushHistory({ ...state, selectedEdgeId: null }, { edges })
      }
      return state
    }

    case 'SET_NODES':
      return pushHistory(state, { nodes: action.nodes })

    case 'VALIDATE':
      return { ...state, validationErrors: validateState(state) }

    case 'MARK_CLEAN':
      return { ...state, isDirty: false }

    case 'UNDO': {
      if (state.historyIndex <= 0) return state
      const idx  = state.historyIndex - 1
      return { ...state, ...state.history[idx], historyIndex: idx }
    }

    case 'REDO': {
      if (state.historyIndex >= state.history.length - 1) return state
      const idx = state.historyIndex + 1
      return { ...state, ...state.history[idx], historyIndex: idx }
    }

    default:
      return state
  }
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function RuleEditor() {
  const [state, dispatch] = useReducer(editorReducer, initialState)
  const [saving,   setSaving]   = useState(false)
  const [showJson, setShowJson] = useState(false)
  const [loadError, setLoadError] = useState(null)

  // Load rules on mount
  useEffect(() => {
    rulesApiService.getRules()
      .then(rules => dispatch({ type: 'LOAD', rules }))
      .catch(err   => setLoadError(err.message))
  }, [])

  // Global keyboard shortcuts
  useEffect(() => {
    function onKey(e) {
      const tag = document.activeElement?.tagName
      const isInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
      if (!isInput) {
        if (e.key === 'Delete' || e.key === 'Backspace') {
          dispatch({ type: 'DELETE_SELECTED' })
        }
      }
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'z' && !e.shiftKey) { e.preventDefault(); dispatch({ type: 'UNDO' }) }
        if (e.key === 'y' || (e.key === 'z' && e.shiftKey)) { e.preventDefault(); dispatch({ type: 'REDO' }) }
        if (e.key === 's') { e.preventDefault(); handleSave() }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }) // intentionally no deps — handleSave uses latest state via closure in effect re-registration

  const handleLoad = useCallback(async () => {
    try {
      const rules = await rulesApiService.getRules()
      dispatch({ type: 'LOAD', rules })
      setLoadError(null)
    } catch (err) {
      alert(`Failed to load rules: ${err.message}`)
    }
  }, [])

  async function handleSave() {
    const errors = validateState(state)
    dispatch({ type: 'VALIDATE' })
    if (errors.length > 0) {
      alert(`Fix validation errors before saving:\n• ${errors.join('\n• ')}`)
      return
    }
    setSaving(true)
    try {
      const rules = serializeRules(state)
      await rulesApiService.putRules(rules)
      dispatch({ type: 'MARK_CLEAN' })
    } catch (err) {
      alert(`Failed to save: ${err.message}`)
    } finally {
      setSaving(false)
    }
  }

  const handleAutoLayout = useCallback(() => {
    const laid = autoLayout(state.nodes, state.edges)
    dispatch({ type: 'SET_NODES', nodes: laid })
  }, [state.nodes, state.edges])

  const handleValidate = useCallback(() => {
    dispatch({ type: 'VALIDATE' })
  }, [])

  const handleSetEntryNode = useCallback(id => {
    dispatch({ type: 'SET_ENTRY_NODE', nodeId: id })
  }, [])

  const handleUpdateNode = useCallback((nodeId, data) => {
    dispatch({ type: 'UPDATE_NODE_DATA', nodeId, data })
  }, [])

  const handleAddNode = useCallback(node => {
    dispatch({ type: 'ADD_NODE', node })
  }, [])

  const handleDropOnCanvas = useCallback((def, clientPos) => {
    const id = `${def.type.toUpperCase()}_${Date.now()}`
    dispatch({
      type: 'ADD_NODE',
      node: {
        id,
        type:     def.type,
        position: { x: Math.max(0, clientPos.x - 120), y: Math.max(0, clientPos.y - 45) },
        data:     { ...def.defaultData, id },
      },
    })
  }, [])

  const selectedNode = state.nodes.find(n => n.id === state.selectedNodeId) || null
  const selectedEdge = state.edges.find(e => e.id === state.selectedEdgeId) || null
  const mainNodeIds  = state.nodes.filter(n => n.data.nodeKind !== 'contributing').map(n => n.id)

  return (
    <EditorContext.Provider value={{ state, dispatch }}>
      <div className="h-screen flex flex-col bg-gray-50 overflow-hidden">
        <TopBar
          rulesVersion={state.rulesVersion}
          isDirty={state.isDirty}
          validationErrors={state.validationErrors}
          canUndo={state.historyIndex > 0}
          canRedo={state.historyIndex < state.history.length - 1}
          saving={saving}
          showJsonPreview={showJson}
          onLoad={handleLoad}
          onSave={handleSave}
          onAutoLayout={handleAutoLayout}
          onValidate={handleValidate}
          onUndo={() => dispatch({ type: 'UNDO' })}
          onRedo={() => dispatch({ type: 'REDO' })}
          onToggleJsonPreview={() => setShowJson(v => !v)}
        />

        {/* Load error */}
        {loadError && (
          <div className="bg-red-50 border-b border-red-200 px-4 py-2 text-xs text-red-700">
            Failed to load rules from API: {loadError} — you can still use the editor and save manually.
          </div>
        )}

        {/* Validation errors banner */}
        {state.validationErrors.length > 0 && (
          <div className="bg-red-50 border-b border-red-200 px-4 py-2">
            <ul className="text-xs text-red-700 space-y-0.5">
              {state.validationErrors.map((e, i) => <li key={i}>• {e}</li>)}
            </ul>
          </div>
        )}

        <div className="flex flex-1 min-h-0 overflow-hidden">
          <LeftSidebar
            entryNode={state.entryNode}
            allNodeIds={mainNodeIds}
            onAddNode={handleAddNode}
            onSetEntryNode={handleSetEntryNode}
          />

          <ReactFlowProvider>
            <GraphCanvas
              nodes={state.nodes}
              edges={state.edges}
              dispatch={dispatch}
              onDrop={handleDropOnCanvas}
            />
          </ReactFlowProvider>

          <RightInspector
            selectedNode={selectedNode}
            selectedEdge={selectedEdge}
            allNodeIds={state.nodes.map(n => n.id)}
            onUpdateNode={handleUpdateNode}
          />
        </div>

        {showJson && (
          <JsonPreviewDrawer
            state={state}
            onClose={() => setShowJson(false)}
          />
        )}
      </div>
    </EditorContext.Provider>
  )
}
