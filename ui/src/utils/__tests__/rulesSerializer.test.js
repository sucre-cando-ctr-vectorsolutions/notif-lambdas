import { describe, it, expect } from 'vitest'
import { serializeRules } from '../rulesSerializer'

describe('rulesSerializer', () => {
  describe('serializeRules', () => {
    const baseState = {
      rulesVersion: 'v2',
      entryNode: 'A',
      nodes: [
        {
          id: 'A',
          type: 'decision',
          position: { x: 100, y: 100 },
          data: {
            id: 'A', description: 'First', cause: 'COMPLAINT', matchMode: 'any',
            eventFilter: ['COMPLAINT'], conditions: [{ field: 'type', op: 'equals', value: 'COMPLAINT' }],
            nodeKind: 'main',
          },
        },
        {
          id: 'B',
          type: 'decision',
          position: { x: 100, y: 300 },
          data: {
            id: 'B', description: 'Second', cause: 'BOUNCE_HARD', matchMode: 'any',
            eventFilter: [], conditions: [],
            nodeKind: 'main',
          },
        },
      ],
      edges: [
        { id: 'e-A-next-B', source: 'A', target: 'B', data: { edgeType: 'next' } },
      ],
    }

    it('serializes basic state to rules.json shape', () => {
      const result = serializeRules(baseState)

      expect(result.version).toBe('v2')
      expect(result.entryNode).toBe('A')
      expect(result.nodes).toHaveLength(2)
      expect(result.contributingNodes).toEqual([])
    })

    it('orders entry node first via BFS', () => {
      const result = serializeRules(baseState)

      expect(result.nodes[0].id).toBe('A')
      expect(result.nodes[1].id).toBe('B')
    })

    it('folds edges back into node fields (next, onMatch, onNoMatch)', () => {
      const result = serializeRules(baseState)

      expect(result.nodes[0].next).toBe('B')
      expect(result.nodes[0].onMatch).toBeNull()
      expect(result.nodes[0].onNoMatch).toBeNull()
      expect(result.nodes[1].next).toBeNull()
    })

    it('handles branch edges (onMatch, onNoMatch)', () => {
      const state = {
        rulesVersion: 'v2',
        entryNode: 'B',
        nodes: [
          { id: 'B', type: 'branch', position: { x: 0, y: 0 }, data: { id: 'B', description: '', cause: 'COMPLAINT', matchMode: 'any', eventFilter: [], conditions: [], nodeKind: 'main' } },
          { id: 'T1', type: 'decision', position: { x: 0, y: 100 }, data: { id: 'T1', description: '', cause: 'DELIVERED', matchMode: 'any', eventFilter: [], conditions: [], nodeKind: 'main' } },
          { id: 'T2', type: 'decision', position: { x: 200, y: 100 }, data: { id: 'T2', description: '', cause: 'BOUNCE_HARD', matchMode: 'any', eventFilter: [], conditions: [], nodeKind: 'main' } },
        ],
        edges: [
          { id: 'e-B-onMatch-T1', source: 'B', target: 'T1', data: { edgeType: 'onMatch' } },
          { id: 'e-B-onNoMatch-T2', source: 'B', target: 'T2', data: { edgeType: 'onNoMatch' } },
        ],
      }

      const result = serializeRules(state)
      expect(result.nodes[0].onMatch).toBe('T1')
      expect(result.nodes[0].onNoMatch).toBe('T2')
    })

    it('preserves ui.position', () => {
      const result = serializeRules(baseState)
      expect(result.nodes[0].ui).toEqual({ position: { x: 100, y: 100 } })
      expect(result.nodes[1].ui).toEqual({ position: { x: 100, y: 300 } })
    })

    it('separates contributing nodes', () => {
      const state = {
        ...baseState,
        nodes: [
          ...baseState.nodes,
          {
            id: 'C',
            type: 'contributing',
            position: { x: 500, y: 500 },
            data: {
              id: 'C', description: 'Contrib', cause: 'THROTTLED', matchMode: 'scan',
              eventFilter: ['DELAY'], conditions: [], nodeKind: 'contributing',
            },
          },
        ],
      }

      const result = serializeRules(state)
      expect(result.nodes).toHaveLength(2)
      expect(result.contributingNodes).toHaveLength(1)
      expect(result.contributingNodes[0].id).toBe('C')
      expect(result.contributingNodes[0].cause).toBe('THROTTLED')
    })

    it('normalizes in/notIn condition values to arrays', () => {
      const state = {
        ...baseState,
        nodes: [
          {
            ...baseState.nodes[0],
            data: {
              ...baseState.nodes[0].data,
              conditions: [
                { field: 'bounceType', op: 'in', value: 'Permanent, Transient' },
                { field: 'type', op: 'equals', value: 'BOUNCE' },
              ],
            },
          },
          baseState.nodes[1],
        ],
      }

      const result = serializeRules(state)
      expect(result.nodes[0].conditions[0].value).toEqual(['Permanent', 'Transient'])
      expect(result.nodes[0].conditions[1].value).toBe('BOUNCE')
    })

    it('normalizes in/notIn with already-array values', () => {
      const state = {
        ...baseState,
        nodes: [
          {
            ...baseState.nodes[0],
            data: {
              ...baseState.nodes[0].data,
              conditions: [{ field: 'bounceType', op: 'in', value: ['Permanent', 'Transient'] }],
            },
          },
          baseState.nodes[1],
        ],
      }

      const result = serializeRules(state)
      expect(result.nodes[0].conditions[0].value).toEqual(['Permanent', 'Transient'])
    })

    it('includes disconnected main nodes after BFS-reachable ones', () => {
      const state = {
        rulesVersion: 'v2',
        entryNode: 'A',
        nodes: [
          { id: 'C', type: 'decision', position: { x: 0, y: 0 }, data: { id: 'C', description: '', cause: 'UNKNOWN', matchMode: 'any', eventFilter: [], conditions: [], nodeKind: 'main' } },
          { id: 'A', type: 'decision', position: { x: 100, y: 0 }, data: { id: 'A', description: '', cause: 'COMPLAINT', matchMode: 'any', eventFilter: [], conditions: [], nodeKind: 'main' } },
          { id: 'B', type: 'decision', position: { x: 200, y: 0 }, data: { id: 'B', description: '', cause: 'DELIVERED', matchMode: 'any', eventFilter: [], conditions: [], nodeKind: 'main' } },
        ],
        edges: [
          { id: 'e-A-next-B', source: 'A', target: 'B', data: { edgeType: 'next' } },
        ],
      }

      const result = serializeRules(state)
      // BFS from A: A → B, then disconnected C
      expect(result.nodes[0].id).toBe('A')
      expect(result.nodes[1].id).toBe('B')
      expect(result.nodes[2].id).toBe('C')
    })

    it('handles empty state', () => {
      const result = serializeRules({ rulesVersion: 'v2', entryNode: '', nodes: [], edges: [] })
      expect(result.nodes).toEqual([])
      expect(result.contributingNodes).toEqual([])
    })
  })
})
