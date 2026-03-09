/**
 * rulesSerializer.js
 * Converts React Flow { nodes[], edges[] } + metadata → rules.json shape.
 *
 * Edges fold back into node fields: next / onMatch / onNoMatch.
 * Positions are written into ui.position on each node.
 * Output order: entry node first, then chain order (BFS from entry), contributing nodes last.
 */

function normalizeConditionValue(condition) {
  const { op, value } = condition
  if (op === 'in' || op === 'notIn') {
    if (Array.isArray(value)) return value
    if (typeof value === 'string') {
      return value.split(',').map(s => s.trim()).filter(Boolean)
    }
    return []
  }
  return value
}

function serializeConditions(conditions) {
  return (conditions || []).map(c => ({
    field: c.field,
    op:    c.op,
    value: normalizeConditionValue(c),
  }))
}

/**
 * @param {{ rulesVersion, entryNode, nodes, edges }} state
 * @returns {object} rules.json-compatible object
 */
export function serializeRules({ rulesVersion, entryNode, nodes, edges }) {
  // Build edge lookup: { [sourceId]: { next?, onMatch?, onNoMatch? } }
  const edgeMap = {}
  for (const edge of (edges || [])) {
    const type = edge.data?.edgeType || 'next'
    if (!edgeMap[edge.source]) edgeMap[edge.source] = {}
    edgeMap[edge.source][type] = edge.target
  }

  const mainNodes = nodes.filter(n => n.data.nodeKind !== 'contributing')
  const contribNodes = nodes.filter(n => n.data.nodeKind === 'contributing')

  // BFS from entry to get stable ordering (entry first, then chain)
  const ordered = []
  const visited = new Set()
  const byId = Object.fromEntries(mainNodes.map(n => [n.id, n]))

  function visit(id) {
    if (!id || visited.has(id) || !byId[id]) return
    visited.add(id)
    ordered.push(byId[id])
    const em = edgeMap[id] || {}
    visit(em.next)
    visit(em.onMatch)
    visit(em.onNoMatch)
  }

  visit(entryNode)
  // Append any disconnected main nodes not reached by BFS
  for (const n of mainNodes) {
    if (!visited.has(n.id)) ordered.push(n)
  }

  const serializedNodes = ordered.map(rfNode => {
    const d  = rfNode.data
    const em = edgeMap[rfNode.id] || {}
    return {
      id:          d.id,
      description: d.description,
      eventFilter: d.eventFilter || [],
      matchMode:   d.matchMode || 'any',
      conditions:  serializeConditions(d.conditions),
      cause:       d.cause,
      next:        em.next      || null,
      onMatch:     em.onMatch   || null,
      onNoMatch:   em.onNoMatch || null,
      ui:          { position: rfNode.position },
    }
  })

  const serializedContrib = contribNodes.map(rfNode => {
    const d = rfNode.data
    return {
      id:          d.id,
      description: d.description,
      eventFilter: d.eventFilter || [],
      matchMode:   d.matchMode || 'any',
      conditions:  serializeConditions(d.conditions),
      cause:       d.cause,
      ui:          { position: rfNode.position },
    }
  })

  return {
    version:            rulesVersion,
    entryNode,
    nodes:              serializedNodes,
    contributingNodes:  serializedContrib,
  }
}
