'use strict';

const { compile }      = require('../../src/classifier/v2/compiler');
const { validateRules } = require('../../src/classifier/v2/schema');

// Minimal valid rules stub
const VALID_RULES = {
  version: 'v2',
  entryNode: 'NODE_A',
  nodes: [
    { id: 'NODE_A', description: 'First node', conditions: [], cause: 'DELIVERED', next: null },
  ],
  contributingNodes: [],
};

describe('validateRules()', () => {
  test('returns no errors for valid rules', () => {
    expect(validateRules(VALID_RULES)).toEqual([]);
  });

  test('rejects non-object input', () => {
    expect(validateRules(null).length).toBeGreaterThan(0);
    expect(validateRules('string').length).toBeGreaterThan(0);
    expect(validateRules([]).length).toBeGreaterThan(0);
  });

  test('requires version string', () => {
    const bad = { ...VALID_RULES, version: 123 };
    expect(validateRules(bad)).toContain('rules.version must be a non-empty string');
  });

  test('requires entryNode string', () => {
    const bad = { ...VALID_RULES, entryNode: '' };
    expect(validateRules(bad)).toContain('rules.entryNode must be a non-empty string');
  });

  test('requires nodes array', () => {
    const bad = { ...VALID_RULES, nodes: 'oops' };
    expect(validateRules(bad).some(e => e.includes('nodes must be an array'))).toBe(true);
  });

  test('detects duplicate node ids', () => {
    const bad = {
      ...VALID_RULES,
      nodes: [
        { id: 'DUP', conditions: [], next: null },
        { id: 'DUP', conditions: [], next: null },
      ],
    };
    expect(validateRules(bad).some(e => e.includes('duplicated'))).toBe(true);
  });

  test('rejects invalid matchMode', () => {
    const bad = {
      ...VALID_RULES,
      nodes: [{ id: 'X', matchMode: 'bogus', conditions: [], next: null }],
    };
    expect(validateRules(bad).some(e => e.includes('matchMode'))).toBe(true);
  });

  test('rejects invalid condition op', () => {
    const bad = {
      ...VALID_RULES,
      nodes: [
        { id: 'X', conditions: [{ field: 'type', op: 'INVALID', value: 'foo' }], next: null },
      ],
    };
    expect(validateRules(bad).some(e => e.includes('.op must be'))).toBe(true);
  });

  test('"in" op requires array value', () => {
    const bad = {
      ...VALID_RULES,
      nodes: [
        { id: 'X', conditions: [{ field: 'errorCode', op: 'in', value: 'NOT_AN_ARRAY' }], next: null },
      ],
    };
    expect(validateRules(bad).some(e => e.includes('must be an array'))).toBe(true);
  });
});

describe('compile()', () => {
  test('returns a graph with nodeMap and entryNode', () => {
    const graph = compile(VALID_RULES);
    expect(graph.entryNode).toBe('NODE_A');
    expect(graph.nodeMap['NODE_A']).toBeDefined();
    expect(graph.version).toBe('v2');
    expect(Array.isArray(graph.contributingNodes)).toBe(true);
  });

  test('throws for invalid rules', () => {
    expect(() => compile({ ...VALID_RULES, version: 123 })).toThrow('Invalid rules');
  });

  test('throws for unknown node reference in next', () => {
    const bad = {
      ...VALID_RULES,
      nodes: [{ id: 'NODE_A', conditions: [], next: 'MISSING_NODE' }],
    };
    expect(() => compile(bad)).toThrow('unknown node');
  });

  test('throws when entryNode does not exist', () => {
    const bad = { ...VALID_RULES, entryNode: 'DOES_NOT_EXIST' };
    expect(() => compile(bad)).toThrow('Entry node');
  });

  test('compiles multi-node chain correctly', () => {
    const rules = {
      version: 'v2',
      entryNode: 'A',
      nodes: [
        { id: 'A', conditions: [], next: 'B' },
        { id: 'B', conditions: [], next: null },
      ],
      contributingNodes: [],
    };
    const graph = compile(rules);
    expect(Object.keys(graph.nodeMap)).toEqual(['A', 'B']);
    expect(graph.nodeMap['A'].next).toBe('B');
  });
});
