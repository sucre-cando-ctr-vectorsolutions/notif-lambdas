import { describe, it, expect } from 'vitest'
import { parseRules } from '../rulesParser'
import { mockRules } from '../../test/fixtures'

describe('rulesParser', () => {
  describe('parseRules', () => {
    it('converts rules JSON into React Flow nodes and edges', () => {
      const { nodes, edges } = parseRules(mockRules)

      expect(nodes).toHaveLength(3) // 2 main + 1 contributing
      expect(edges).toHaveLength(1) // COMPLAINT_CHECK → BOUNCE_CHECK via next
    })

    it('assigns correct node types based on routing fields', () => {
      const { nodes } = parseRules(mockRules)

      const complaint = nodes.find(n => n.id === 'COMPLAINT_CHECK')
      expect(complaint.type).toBe('decision') // has next but no onMatch/onNoMatch

      const contrib = nodes.find(n => n.id === 'THROTTLE_SIGNAL')
      expect(contrib.type).toBe('contributing')
    })

    it('detects branch nodes when onMatch/onNoMatch is present', () => {
      const branchRules = {
        ...mockRules,
        nodes: [{
          id: 'BRANCH_NODE',
          description: 'A branch',
          cause: 'COMPLAINT',
          matchMode: 'any',
          eventFilter: [],
          conditions: [],
          next: null,
          onMatch: 'COMPLAINT_CHECK',
          onNoMatch: 'BOUNCE_CHECK',
          ui: { position: { x: 0, y: 0 } },
        }],
      }

      const { nodes } = parseRules(branchRules)
      expect(nodes.find(n => n.id === 'BRANCH_NODE').type).toBe('branch')
    })

    it('preserves ui.position from rules', () => {
      const { nodes } = parseRules(mockRules)

      const complaint = nodes.find(n => n.id === 'COMPLAINT_CHECK')
      expect(complaint.position).toEqual({ x: 100, y: 100 })

      const bounce = nodes.find(n => n.id === 'BOUNCE_CHECK')
      expect(bounce.position).toEqual({ x: 100, y: 300 })
    })

    it('uses default positions when ui.position is absent', () => {
      const rules = {
        version: 'v2',
        entryNode: 'A',
        nodes: [
          { id: 'A', cause: 'COMPLAINT', matchMode: 'any', conditions: [], eventFilter: [], next: null },
          { id: 'B', cause: 'BOUNCE_HARD', matchMode: 'any', conditions: [], eventFilter: [], next: null },
        ],
        contributingNodes: [],
      }

      const { nodes } = parseRules(rules)
      // Default positions use col * 280 spacing
      expect(nodes[0].position.x).toBe(100)
      expect(nodes[1].position.x).toBe(380) // 100 + 1 * 280
    })

    it('marks entry node via isEntry flag', () => {
      const { nodes } = parseRules(mockRules)

      const entry = nodes.find(n => n.id === 'COMPLAINT_CHECK')
      expect(entry.data.isEntry).toBe(true)

      const nonEntry = nodes.find(n => n.id === 'BOUNCE_CHECK')
      expect(nonEntry.data.isEntry).toBe(false)
    })

    it('populates node data fields correctly', () => {
      const { nodes } = parseRules(mockRules)

      const complaint = nodes.find(n => n.id === 'COMPLAINT_CHECK')
      expect(complaint.data.description).toBe('Check for complaint events')
      expect(complaint.data.cause).toBe('COMPLAINT')
      expect(complaint.data.matchMode).toBe('any')
      expect(complaint.data.eventFilter).toEqual(['COMPLAINT'])
      expect(complaint.data.conditions).toEqual([{ field: 'type', op: 'equals', value: 'COMPLAINT' }])
      expect(complaint.data.next).toBe('BOUNCE_CHECK')
      expect(complaint.data.nodeKind).toBe('main')
    })

    it('creates contributing nodes with nodeKind "contributing"', () => {
      const { nodes } = parseRules(mockRules)

      const contrib = nodes.find(n => n.id === 'THROTTLE_SIGNAL')
      expect(contrib.data.nodeKind).toBe('contributing')
      expect(contrib.data.isEntry).toBe(false)
      expect(contrib.data.cause).toBe('THROTTLED')
    })

    it('creates edges with correct styling metadata', () => {
      const { edges } = parseRules(mockRules)

      const nextEdge = edges.find(e => e.data.edgeType === 'next')
      expect(nextEdge).toBeDefined()
      expect(nextEdge.source).toBe('COMPLAINT_CHECK')
      expect(nextEdge.target).toBe('BOUNCE_CHECK')
      expect(nextEdge.type).toBe('smoothstep')
      expect(nextEdge.style.stroke).toBe('#9ca3af')
    })

    it('creates onMatch and onNoMatch edges for branch nodes', () => {
      const branchRules = {
        version: 'v2',
        entryNode: 'B',
        nodes: [{
          id: 'B',
          cause: 'COMPLAINT',
          matchMode: 'any',
          conditions: [],
          eventFilter: [],
          next: null,
          onMatch: 'T1',
          onNoMatch: 'T2',
          ui: { position: { x: 0, y: 0 } },
        },
        { id: 'T1', cause: 'DELIVERED', matchMode: 'any', conditions: [], eventFilter: [], next: null, ui: { position: { x: 0, y: 100 } } },
        { id: 'T2', cause: 'BOUNCE_HARD', matchMode: 'any', conditions: [], eventFilter: [], next: null, ui: { position: { x: 200, y: 100 } } },
        ],
        contributingNodes: [],
      }

      const { edges } = parseRules(branchRules)
      const matchEdge = edges.find(e => e.data.edgeType === 'onMatch')
      const noMatchEdge = edges.find(e => e.data.edgeType === 'onNoMatch')

      expect(matchEdge.style.stroke).toBe('#22c55e')
      expect(matchEdge.label).toBe('match')
      expect(noMatchEdge.style.stroke).toBe('#f97316')
      expect(noMatchEdge.label).toBe('no match')
    })

    it('handles empty rules gracefully', () => {
      const { nodes, edges } = parseRules({ nodes: [], contributingNodes: [] })
      expect(nodes).toEqual([])
      expect(edges).toEqual([])
    })

    it('handles missing fields with defaults', () => {
      const rules = {
        version: 'v2',
        entryNode: 'A',
        nodes: [{ id: 'A' }],
        contributingNodes: [],
      }

      const { nodes } = parseRules(rules)
      expect(nodes[0].data.description).toBe('')
      expect(nodes[0].data.cause).toBe('')
      expect(nodes[0].data.matchMode).toBe('any')
      expect(nodes[0].data.eventFilter).toEqual([])
      expect(nodes[0].data.conditions).toEqual([])
    })
  })
})
