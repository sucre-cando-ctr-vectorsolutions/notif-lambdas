'use strict';

/**
 * Render the compiled taxonomy graph in a textual format.
 *
 * @param {object} graph  - compiled graph from compiler.js
 * @param {'mermaid'|'dot'|'json'} [format='mermaid']
 * @returns {string}
 * @throws {Error} for unknown format
 */
function render(graph, format) {
  switch (format || 'mermaid') {
    case 'mermaid': return _mermaid(graph);
    case 'dot':     return _dot(graph);
    case 'json':    return JSON.stringify(graph, null, 2);
    default:
      throw new Error(`Unknown render format: "${format}"`);
  }
}

// ── Mermaid ─────────────────────────────────────────────────────────────────

function _mermaid(graph) {
  const { nodeMap, contributingNodes } = graph;
  const lines = ['graph TD'];

  for (const node of Object.values(nodeMap)) {
    const label = _esc(node.description || node.id);
    if (node.cause) {
      lines.push(`  ${node.id}["${label}<br/>[${node.cause}]"]`);
    } else {
      lines.push(`  ${node.id}["${label}"]`);
    }
    if (node.onMatch)  lines.push(`  ${node.id} -->|match| ${node.onMatch}`);
    if (node.onNoMatch) lines.push(`  ${node.id} -->|no match| ${node.onNoMatch}`);
    else if (node.next) lines.push(`  ${node.id} --> ${node.next}`);
  }

  if (Array.isArray(contributingNodes) && contributingNodes.length > 0) {
    lines.push('  subgraph Contributing');
    for (const cn of contributingNodes) {
      lines.push(`  ${cn.id}["▶ ${_esc(cn.description || cn.id)}<br/>[${cn.cause}]"]:::contrib`);
    }
    lines.push('  end');
  }

  lines.push('  classDef contrib fill:#e8f4e8,stroke:#4a9,color:#333');
  return lines.join('\n');
}

// ── DOT (Graphviz) ──────────────────────────────────────────────────────────

function _dot(graph) {
  const { nodeMap, contributingNodes } = graph;
  const lines = [
    'digraph TaxonomyV2 {',
    '  rankdir=TB;',
    '  node [shape=box, style="rounded,filled", fillcolor=white, fontname=Helvetica];',
  ];

  for (const node of Object.values(nodeMap)) {
    const label = node.cause
      ? `${node.id}\\n[${node.cause}]`
      : node.id;
    lines.push(`  "${node.id}" [label="${label}"];`);
    if (node.onMatch)   lines.push(`  "${node.id}" -> "${node.onMatch}" [label="match"];`);
    if (node.onNoMatch) lines.push(`  "${node.id}" -> "${node.onNoMatch}" [label="no match"];`);
    else if (node.next) lines.push(`  "${node.id}" -> "${node.next}";`);
  }

  if (Array.isArray(contributingNodes) && contributingNodes.length > 0) {
    lines.push('  subgraph cluster_contrib {');
    lines.push('    label="Contributing"; style=dashed; color="#4a9";');
    for (const cn of contributingNodes) {
      lines.push(`    "${cn.id}" [label="${cn.id}\\n(${cn.cause})", style="dashed,filled", fillcolor="#e8f4e8"];`);
    }
    lines.push('  }');
  }

  lines.push('}');
  return lines.join('\n');
}

function _esc(s) {
  return String(s).replace(/"/g, '&quot;');
}

module.exports = { render };
