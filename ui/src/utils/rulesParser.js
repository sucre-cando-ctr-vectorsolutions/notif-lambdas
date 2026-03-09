/**
 * rulesParser.js
 * Converts rules.json → React Flow { nodes[], edges[] }
 *
 * Edge encoding:
 *   next     → solid gray arrow
 *   onMatch  → solid green arrow  labeled "match"
 *   onNoMatch→ dashed orange arrow labeled "no match"
 */

const EDGE_STYLES = {
  next: {
    style: { stroke: '#9ca3af', strokeWidth: 2 },
    labelStyle: {},
    labelBgStyle: {},
    animated: false,
  },
  onMatch: {
    style: { stroke: '#22c55e', strokeWidth: 2 },
    label: 'match',
    labelStyle: { fill: '#16a34a', fontSize: 11, fontWeight: 600 },
    labelBgStyle: { fill: '#f0fdf4' },
    animated: false,
  },
  onNoMatch: {
    style: { stroke: '#f97316', strokeWidth: 2, strokeDasharray: '6 3' },
    label: 'no match',
    labelStyle: { fill: '#ea580c', fontSize: 11, fontWeight: 600 },
    labelBgStyle: { fill: '#fff7ed' },
    animated: false,
  },
}

function makeEdge(sourceId, targetId, edgeType) {
  return {
    id: `e-${sourceId}-${edgeType}-${targetId}`,
    source: sourceId,
    target: targetId,
    sourceHandle: edgeType,
    targetHandle: 'target',
    type: 'smoothstep',
    data: { edgeType },
    markerEnd: { type: 'arrowclosed', color: EDGE_STYLES[edgeType].style.stroke },
    ...EDGE_STYLES[edgeType],
  }
}

function nodeTypeFor(ruleNode) {
  if (ruleNode.onMatch || ruleNode.onNoMatch) return 'branch'
  return 'decision'
}

/**
 * @param {object} rules - parsed rules.json
 * @returns {{ nodes: RFNode[], edges: RFEdge[] }}
 */
export function parseRules(rules) {
  const nodes = []
  const edges = []

  // Default grid positions (used when ui.position is absent)
  let col = 0
  const COL_W = 280
  const ROW_H = 160

  for (const ruleNode of (rules.nodes || [])) {
    const pos = ruleNode.ui?.position || { x: 100 + col * COL_W, y: 100 }
    col++

    nodes.push({
      id: ruleNode.id,
      type: nodeTypeFor(ruleNode),
      position: pos,
      data: {
        id: ruleNode.id,
        description: ruleNode.description || '',
        cause: ruleNode.cause || '',
        matchMode: ruleNode.matchMode || 'any',
        eventFilter: ruleNode.eventFilter || [],
        conditions: ruleNode.conditions || [],
        next: ruleNode.next || null,
        onMatch: ruleNode.onMatch || null,
        onNoMatch: ruleNode.onNoMatch || null,
        nodeKind: 'main',
        isEntry: ruleNode.id === rules.entryNode,
      },
    })

    if (ruleNode.next)      edges.push(makeEdge(ruleNode.id, ruleNode.next,      'next'))
    if (ruleNode.onMatch)   edges.push(makeEdge(ruleNode.id, ruleNode.onMatch,   'onMatch'))
    if (ruleNode.onNoMatch) edges.push(makeEdge(ruleNode.id, ruleNode.onNoMatch, 'onNoMatch'))
  }

  // Contributing nodes placed below the main chain
  let cCol = 0
  for (const contribNode of (rules.contributingNodes || [])) {
    const pos = contribNode.ui?.position || { x: 100 + cCol * COL_W, y: 100 + ROW_H * 3 }
    cCol++

    nodes.push({
      id: contribNode.id,
      type: 'contributing',
      position: pos,
      data: {
        id: contribNode.id,
        description: contribNode.description || '',
        cause: contribNode.cause || '',
        matchMode: contribNode.matchMode || 'any',
        eventFilter: contribNode.eventFilter || [],
        conditions: contribNode.conditions || [],
        nodeKind: 'contributing',
        isEntry: false,
      },
    })
  }

  return { nodes, edges }
}
