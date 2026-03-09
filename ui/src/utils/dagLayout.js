import dagre from 'dagre'

const NODE_WIDTH  = 240
const NODE_HEIGHT = 90

/**
 * Runs dagre auto-layout on the given RF nodes + edges.
 * Returns a new nodes array with updated positions.
 * Contributing nodes are laid out separately below the main chain.
 *
 * @param {RFNode[]} nodes
 * @param {RFEdge[]} edges
 * @param {'TB'|'LR'} direction
 * @returns {RFNode[]}
 */
export function autoLayout(nodes, edges, direction = 'TB') {
  const mainNodes    = nodes.filter(n => n.data.nodeKind !== 'contributing')
  const contribNodes = nodes.filter(n => n.data.nodeKind === 'contributing')

  // Layout main chain
  const g = new dagre.graphlib.Graph()
  g.setDefaultEdgeLabel(() => ({}))
  g.setGraph({ rankdir: direction, nodesep: 60, ranksep: 100, marginx: 40, marginy: 40 })

  for (const node of mainNodes) {
    g.setNode(node.id, { width: NODE_WIDTH, height: NODE_HEIGHT })
  }
  for (const edge of edges) {
    if (mainNodes.some(n => n.id === edge.source) && mainNodes.some(n => n.id === edge.target)) {
      g.setEdge(edge.source, edge.target)
    }
  }

  dagre.layout(g)

  let maxY = 0
  const layoutedMain = mainNodes.map(node => {
    const n = g.node(node.id)
    if (!n) return node
    const y = n.y - NODE_HEIGHT / 2
    if (y + NODE_HEIGHT > maxY) maxY = y + NODE_HEIGHT
    return { ...node, position: { x: n.x - NODE_WIDTH / 2, y } }
  })

  // Layout contributing nodes in a row below
  const contribY   = maxY + 120
  const totalWidth = contribNodes.length * (NODE_WIDTH + 40)
  const startX     = -totalWidth / 2 + NODE_WIDTH / 2

  const layoutedContrib = contribNodes.map((node, i) => ({
    ...node,
    position: { x: startX + i * (NODE_WIDTH + 40), y: contribY },
  }))

  return [...layoutedMain, ...layoutedContrib]
}
