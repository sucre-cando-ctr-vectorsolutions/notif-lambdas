'use strict';

const { compile }  = require('../../src/classifier/v2/compiler');
const { render }   = require('../../src/classifier/v2/renderer');
const { clearCache, loadV2Taxonomy } = require('../../src/classifier/v2/loader');

let graph;

beforeAll(() => {
  clearCache();
  const taxonomy = loadV2Taxonomy('v2');
  graph = compile(taxonomy.rules);
});

describe('render() — mermaid (default)', () => {
  test('starts with "graph TD"', () => {
    const out = render(graph);
    expect(out.startsWith('graph TD')).toBe(true);
  });

  test('contains all node ids', () => {
    const out = render(graph);
    for (const id of Object.keys(graph.nodeMap)) {
      expect(out).toContain(id);
    }
  });

  test('contains contributing node ids', () => {
    const out = render(graph);
    for (const cn of graph.contributingNodes) {
      expect(out).toContain(cn.id);
    }
  });

  test('includes classDef for contrib style', () => {
    const out = render(graph);
    expect(out).toContain('classDef contrib');
  });
});

describe('render() — dot', () => {
  test('starts with "digraph"', () => {
    const out = render(graph, 'dot');
    expect(out.startsWith('digraph')).toBe(true);
  });

  test('closes with closing brace', () => {
    const out = render(graph, 'dot');
    expect(out.trimEnd().endsWith('}')).toBe(true);
  });

  test('contains all node ids as DOT nodes', () => {
    const out = render(graph, 'dot');
    for (const id of Object.keys(graph.nodeMap)) {
      expect(out).toContain(`"${id}"`);
    }
  });

  test('includes contributing subgraph', () => {
    const out = render(graph, 'dot');
    expect(out).toContain('cluster_contrib');
  });
});

describe('render() — json', () => {
  test('is valid JSON', () => {
    const out = render(graph, 'json');
    expect(() => JSON.parse(out)).not.toThrow();
  });

  test('contains entryNode', () => {
    const parsed = JSON.parse(render(graph, 'json'));
    expect(parsed.entryNode).toBe(graph.entryNode);
  });
});

describe('render() — unknown format', () => {
  test('throws for unknown format', () => {
    expect(() => render(graph, 'xml')).toThrow('Unknown render format');
  });
});
