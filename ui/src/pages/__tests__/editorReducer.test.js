import { describe, it, expect } from 'vitest'
import { editorReducer, initialState, validateState } from '../RuleEditor'
import { mockRules } from '../../test/fixtures'

function loadedState() {
  return editorReducer(initialState, { type: 'LOAD', rules: mockRules })
}

describe('editorReducer', () => {
  describe('LOAD', () => {
    it('loads rules into state', () => {
      const state = loadedState()
      expect(state.rulesVersion).toBe('v2')
      expect(state.entryNode).toBe('COMPLAINT_CHECK')
      expect(state.nodes).toHaveLength(3) // 2 main + 1 contributing
      expect(state.edges).toHaveLength(1)
      expect(state.isDirty).toBe(false)
      expect(state.history).toHaveLength(1)
      expect(state.historyIndex).toBe(0)
    })

    it('marks the entry node', () => {
      const state = loadedState()
      const entry = state.nodes.find(n => n.id === 'COMPLAINT_CHECK')
      expect(entry.data.isEntry).toBe(true)
      const nonEntry = state.nodes.find(n => n.id === 'BOUNCE_CHECK')
      expect(nonEntry.data.isEntry).toBe(false)
    })

    it('defaults version to v2 when absent', () => {
      const state = editorReducer(initialState, { type: 'LOAD', rules: { ...mockRules, version: undefined } })
      expect(state.rulesVersion).toBe('v2')
    })
  })

  describe('ADD_NODE', () => {
    it('adds a node and pushes history', () => {
      const state = loadedState()
      const newNode = { id: 'NEW_1', type: 'decision', position: { x: 0, y: 0 }, data: { id: 'NEW_1', nodeKind: 'main' } }
      const next = editorReducer(state, { type: 'ADD_NODE', node: newNode })

      expect(next.nodes).toHaveLength(4)
      expect(next.isDirty).toBe(true)
      expect(next.historyIndex).toBe(1)
    })
  })

  describe('APPLY_NODE_CHANGES', () => {
    it('applies position changes without pushing history', () => {
      const state = loadedState()
      const changes = [{ type: 'position', id: 'COMPLAINT_CHECK', position: { x: 500, y: 500 } }]
      const next = editorReducer(state, { type: 'APPLY_NODE_CHANGES', changes })

      expect(next.isDirty).toBe(true)
      expect(next.historyIndex).toBe(0) // no history push for position-only
    })

    it('pushes history for structural changes', () => {
      const state = loadedState()
      const changes = [{ type: 'remove', id: 'BOUNCE_CHECK' }]
      const next = editorReducer(state, { type: 'APPLY_NODE_CHANGES', changes })

      expect(next.historyIndex).toBe(1)
    })
  })

  describe('APPLY_EDGE_CHANGES', () => {
    it('applies edge changes and pushes history', () => {
      const state = loadedState()
      const changes = [{ type: 'remove', id: state.edges[0].id }]
      const next = editorReducer(state, { type: 'APPLY_EDGE_CHANGES', changes })

      expect(next.edges).toHaveLength(0)
      expect(next.historyIndex).toBe(1)
    })
  })

  describe('ADD_EDGE', () => {
    it('adds an edge and pushes history', () => {
      const state = loadedState()
      const edge = { id: 'e-new', source: 'BOUNCE_CHECK', target: 'COMPLAINT_CHECK', sourceHandle: 'next', data: { edgeType: 'next' } }
      const next = editorReducer(state, { type: 'ADD_EDGE', edge })

      expect(next.edges).toHaveLength(2)
      expect(next.historyIndex).toBe(1)
    })

    it('replaces existing edge on same source handle', () => {
      const state = loadedState()
      // The existing edge is from COMPLAINT_CHECK via "next" handle
      const edge = { id: 'e-new', source: 'COMPLAINT_CHECK', target: 'THROTTLE_SIGNAL', sourceHandle: 'next', data: { edgeType: 'next' } }
      const next = editorReducer(state, { type: 'ADD_EDGE', edge })

      // Should still have 1 edge from COMPLAINT_CHECK (the new one replaces the old)
      const fromComplaint = next.edges.filter(e => e.source === 'COMPLAINT_CHECK')
      expect(fromComplaint).toHaveLength(1)
      expect(fromComplaint[0].target).toBe('THROTTLE_SIGNAL')
    })
  })

  describe('UPDATE_NODE_DATA', () => {
    it('updates node data fields', () => {
      const state = loadedState()
      const next = editorReducer(state, {
        type: 'UPDATE_NODE_DATA',
        nodeId: 'COMPLAINT_CHECK',
        data: { description: 'Updated description' },
      })

      const node = next.nodes.find(n => n.id === 'COMPLAINT_CHECK')
      expect(node.data.description).toBe('Updated description')
    })

    it('remaps edges when node ID changes', () => {
      const state = loadedState()
      const next = editorReducer(state, {
        type: 'UPDATE_NODE_DATA',
        nodeId: 'COMPLAINT_CHECK',
        data: { id: 'RENAMED_NODE' },
      })

      const node = next.nodes.find(n => n.id === 'RENAMED_NODE')
      expect(node).toBeDefined()
      expect(node.data.id).toBe('RENAMED_NODE')

      // Edge source should be remapped
      const edge = next.edges.find(e => e.source === 'RENAMED_NODE')
      expect(edge).toBeDefined()
    })

    it('updates entryNode when renamed node is the entry', () => {
      const state = loadedState()
      const next = editorReducer(state, {
        type: 'UPDATE_NODE_DATA',
        nodeId: 'COMPLAINT_CHECK',
        data: { id: 'NEW_ENTRY' },
      })

      expect(next.entryNode).toBe('NEW_ENTRY')
    })

    it('changes node type to branch when onMatch is set', () => {
      const state = loadedState()
      const next = editorReducer(state, {
        type: 'UPDATE_NODE_DATA',
        nodeId: 'COMPLAINT_CHECK',
        data: { onMatch: 'BOUNCE_CHECK' },
      })

      const node = next.nodes.find(n => n.id === 'COMPLAINT_CHECK')
      expect(node.type).toBe('branch')
    })

    it('keeps contributing type regardless of routing', () => {
      const state = loadedState()
      const next = editorReducer(state, {
        type: 'UPDATE_NODE_DATA',
        nodeId: 'THROTTLE_SIGNAL',
        data: { description: 'test' },
      })

      const node = next.nodes.find(n => n.id === 'THROTTLE_SIGNAL')
      expect(node.type).toBe('contributing')
    })
  })

  describe('SET_ENTRY_NODE', () => {
    it('sets the entry node and marks isEntry flags', () => {
      const state = loadedState()
      const next = editorReducer(state, { type: 'SET_ENTRY_NODE', nodeId: 'BOUNCE_CHECK' })

      expect(next.entryNode).toBe('BOUNCE_CHECK')
      expect(next.nodes.find(n => n.id === 'BOUNCE_CHECK').data.isEntry).toBe(true)
      expect(next.nodes.find(n => n.id === 'COMPLAINT_CHECK').data.isEntry).toBe(false)
    })
  })

  describe('SET_SELECTION', () => {
    it('sets selected node', () => {
      const state = loadedState()
      const next = editorReducer(state, { type: 'SET_SELECTION', nodeId: 'COMPLAINT_CHECK', edgeId: null })
      expect(next.selectedNodeId).toBe('COMPLAINT_CHECK')
      expect(next.selectedEdgeId).toBeNull()
    })

    it('sets selected edge', () => {
      const state = loadedState()
      const next = editorReducer(state, { type: 'SET_SELECTION', nodeId: null, edgeId: 'e-1' })
      expect(next.selectedNodeId).toBeNull()
      expect(next.selectedEdgeId).toBe('e-1')
    })

    it('clears selection', () => {
      const state = { ...loadedState(), selectedNodeId: 'A', selectedEdgeId: 'B' }
      const next = editorReducer(state, { type: 'SET_SELECTION' })
      expect(next.selectedNodeId).toBeNull()
      expect(next.selectedEdgeId).toBeNull()
    })
  })

  describe('DELETE_SELECTED', () => {
    it('deletes selected node and its edges', () => {
      let state = loadedState()
      state = editorReducer(state, { type: 'SET_SELECTION', nodeId: 'BOUNCE_CHECK' })
      const next = editorReducer(state, { type: 'DELETE_SELECTED' })

      expect(next.nodes.find(n => n.id === 'BOUNCE_CHECK')).toBeUndefined()
      // Edge from COMPLAINT_CHECK→BOUNCE_CHECK should be gone
      expect(next.edges.find(e => e.target === 'BOUNCE_CHECK')).toBeUndefined()
      expect(next.selectedNodeId).toBeNull()
    })

    it('deletes selected edge', () => {
      let state = loadedState()
      const edgeId = state.edges[0].id
      state = editorReducer(state, { type: 'SET_SELECTION', nodeId: null, edgeId })
      const next = editorReducer(state, { type: 'DELETE_SELECTED' })

      expect(next.edges.find(e => e.id === edgeId)).toBeUndefined()
      expect(next.selectedEdgeId).toBeNull()
    })

    it('does nothing when nothing is selected', () => {
      const state = loadedState()
      const next = editorReducer(state, { type: 'DELETE_SELECTED' })
      expect(next).toBe(state)
    })
  })

  describe('SET_NODES', () => {
    it('replaces nodes and pushes history', () => {
      const state = loadedState()
      const newNodes = [state.nodes[0]]
      const next = editorReducer(state, { type: 'SET_NODES', nodes: newNodes })

      expect(next.nodes).toHaveLength(1)
      expect(next.historyIndex).toBe(1)
    })
  })

  describe('VALIDATE', () => {
    it('stores validation errors in state', () => {
      let state = loadedState()
      state = { ...state, entryNode: '' }
      const next = editorReducer(state, { type: 'VALIDATE' })
      expect(next.validationErrors.length).toBeGreaterThan(0)
    })
  })

  describe('MARK_CLEAN', () => {
    it('sets isDirty to false', () => {
      let state = loadedState()
      state = editorReducer(state, { type: 'ADD_NODE', node: { id: 'X', type: 'decision', position: { x: 0, y: 0 }, data: { id: 'X', nodeKind: 'main' } } })
      expect(state.isDirty).toBe(true)

      const next = editorReducer(state, { type: 'MARK_CLEAN' })
      expect(next.isDirty).toBe(false)
    })
  })

  describe('UNDO/REDO', () => {
    it('undoes the last change', () => {
      let state = loadedState()
      const originalLen = state.nodes.length
      state = editorReducer(state, { type: 'ADD_NODE', node: { id: 'X', type: 'decision', position: { x: 0, y: 0 }, data: { id: 'X', nodeKind: 'main' } } })
      expect(state.nodes).toHaveLength(originalLen + 1)

      state = editorReducer(state, { type: 'UNDO' })
      expect(state.nodes).toHaveLength(originalLen)
    })

    it('redoes an undone change', () => {
      let state = loadedState()
      const node = { id: 'X', type: 'decision', position: { x: 0, y: 0 }, data: { id: 'X', nodeKind: 'main' } }
      state = editorReducer(state, { type: 'ADD_NODE', node })
      const withNode = state.nodes.length

      state = editorReducer(state, { type: 'UNDO' })
      expect(state.nodes.length).toBeLessThan(withNode)

      state = editorReducer(state, { type: 'REDO' })
      expect(state.nodes).toHaveLength(withNode)
    })

    it('does nothing on undo at beginning of history', () => {
      const state = loadedState()
      const next = editorReducer(state, { type: 'UNDO' })
      expect(next).toBe(state)
    })

    it('does nothing on redo at end of history', () => {
      const state = loadedState()
      const next = editorReducer(state, { type: 'REDO' })
      expect(next).toBe(state)
    })
  })

  describe('default', () => {
    it('returns state for unknown action', () => {
      const state = loadedState()
      const next = editorReducer(state, { type: 'UNKNOWN_ACTION' })
      expect(next).toBe(state)
    })
  })
})

describe('validateState', () => {
  it('returns error for missing entry node', () => {
    const errors = validateState({ nodes: [], edges: [], entryNode: '' })
    expect(errors).toContain('No entry node selected')
  })

  it('returns error for non-existent entry node', () => {
    const errors = validateState({
      nodes: [{ id: 'A', data: { cause: 'X', nodeKind: 'main' } }],
      edges: [],
      entryNode: 'MISSING',
    })
    expect(errors).toContain('Entry node "MISSING" does not exist')
  })

  it('returns error for empty node ID', () => {
    const errors = validateState({
      nodes: [{ id: '', data: { cause: 'X', nodeKind: 'main' } }],
      edges: [],
      entryNode: '',
    })
    expect(errors).toContain('A node has an empty ID')
  })

  it('returns error for duplicate node IDs', () => {
    const errors = validateState({
      nodes: [
        { id: 'A', data: { cause: 'X', nodeKind: 'main' } },
        { id: 'A', data: { cause: 'Y', nodeKind: 'main' } },
      ],
      edges: [],
      entryNode: 'A',
    })
    expect(errors).toContain('Duplicate node ID: "A"')
  })

  it('returns error for edge targeting non-existent node', () => {
    const errors = validateState({
      nodes: [{ id: 'A', data: { cause: 'X', nodeKind: 'main' } }],
      edges: [{ target: 'GONE' }],
      entryNode: 'A',
    })
    expect(errors).toContain('Edge target "GONE" does not exist')
  })

  it('returns error for main node without cause', () => {
    const errors = validateState({
      nodes: [{ id: 'A', data: { cause: '', nodeKind: 'main' } }],
      edges: [],
      entryNode: 'A',
    })
    expect(errors).toContain('Node "A" has no cause set')
  })

  it('does not error on contributing node without cause', () => {
    const errors = validateState({
      nodes: [
        { id: 'A', data: { cause: 'X', nodeKind: 'main' } },
        { id: 'C', data: { cause: '', nodeKind: 'contributing' } },
      ],
      edges: [],
      entryNode: 'A',
    })
    expect(errors).not.toContain('Node "C" has no cause set')
  })

  it('returns no errors for valid state', () => {
    const errors = validateState({
      nodes: [
        { id: 'A', data: { cause: 'COMPLAINT', nodeKind: 'main' } },
        { id: 'B', data: { cause: 'BOUNCE_HARD', nodeKind: 'main' } },
      ],
      edges: [{ target: 'B' }],
      entryNode: 'A',
    })
    expect(errors).toHaveLength(0)
  })
})
