import { describe, it, expect } from 'vitest'
import { autoLayout } from '../dagLayout'

describe('dagLayout', () => {
  describe('autoLayout', () => {
    const makeNode = (id, nodeKind = 'main') => ({
      id,
      type: nodeKind === 'contributing' ? 'contributing' : 'decision',
      position: { x: 0, y: 0 },
      data: { id, nodeKind },
    })

    it('lays out main nodes using dagre hierarchy', () => {
      const nodes = [makeNode('A'), makeNode('B')]
      const edges = [{ source: 'A', target: 'B' }]

      const result = autoLayout(nodes, edges)

      // A should be above B
      const a = result.find(n => n.id === 'A')
      const b = result.find(n => n.id === 'B')
      expect(a.position.y).toBeLessThan(b.position.y)
    })

    it('places contributing nodes below the main chain', () => {
      const nodes = [makeNode('A'), makeNode('C', 'contributing')]
      const edges = []

      const result = autoLayout(nodes, edges)

      const a = result.find(n => n.id === 'A')
      const c = result.find(n => n.id === 'C')
      expect(c.position.y).toBeGreaterThan(a.position.y)
    })

    it('spaces multiple contributing nodes horizontally', () => {
      const nodes = [
        makeNode('A'),
        makeNode('C1', 'contributing'),
        makeNode('C2', 'contributing'),
      ]

      const result = autoLayout(nodes, [])

      const c1 = result.find(n => n.id === 'C1')
      const c2 = result.find(n => n.id === 'C2')
      expect(c1.position.y).toBe(c2.position.y)
      expect(c1.position.x).not.toBe(c2.position.x)
    })

    it('returns new node objects (immutable)', () => {
      const nodes = [makeNode('A')]
      const result = autoLayout(nodes, [])
      expect(result[0]).not.toBe(nodes[0])
    })

    it('handles empty input', () => {
      const result = autoLayout([], [])
      expect(result).toEqual([])
    })

    it('handles nodes with no edges', () => {
      const nodes = [makeNode('A'), makeNode('B'), makeNode('C')]
      const result = autoLayout(nodes, [])
      expect(result).toHaveLength(3)
      result.forEach(n => {
        expect(n.position.x).toBeDefined()
        expect(n.position.y).toBeDefined()
      })
    })

    it('handles complex graph with multiple paths', () => {
      const nodes = [makeNode('A'), makeNode('B'), makeNode('C')]
      const edges = [
        { source: 'A', target: 'B' },
        { source: 'A', target: 'C' },
      ]

      const result = autoLayout(nodes, edges)
      const a = result.find(n => n.id === 'A')
      const b = result.find(n => n.id === 'B')
      const c = result.find(n => n.id === 'C')

      // A is parent of B and C, so should be above them
      expect(a.position.y).toBeLessThan(b.position.y)
      expect(a.position.y).toBeLessThan(c.position.y)
    })
  })
})
