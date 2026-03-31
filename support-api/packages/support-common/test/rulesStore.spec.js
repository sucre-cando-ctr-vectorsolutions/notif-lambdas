'use strict';

/**
 * Tests for the rulesStore module.
 *
 * Tests filesystem fallback, in-memory caching, cache clearing after putRules,
 * and S3 path with mocked @aws-sdk/client-s3.
 */

const fs   = require('fs');
const path = require('path');
const os   = require('os');

// Save original env
const originalEnv = { ...process.env };

afterEach(() => {
  process.env = { ...originalEnv };
  jest.resetModules();
});

// ── Helper: load a fresh rulesStore instance ────────────────────────────────

function loadRulesStore(envOverrides = {}) {
  let store;
  Object.assign(process.env, {
    NODE_ENV: 'test',
    AUTH_MODE: 'none',
    RULES_BUCKET: '',
    RULES_KEY: '',
    ...envOverrides,
  });
  jest.isolateModules(() => {
    store = require('../src/util/rulesStore');
  });
  return store;
}

// ── Sample rules object ─────────────────────────────────────────────────────

const sampleRules = {
  version: 'v2',
  entryNode: 'CHECK_COMPLAINT',
  nodes: [
    {
      id: 'CHECK_COMPLAINT',
      description: 'Spam complaint received',
      eventFilter: ['COMPLAINT'],
      matchMode: 'any',
      conditions: [{ field: 'type', op: 'equals', value: 'COMPLAINT' }],
      cause: 'COMPLAINT',
      next: null,
      onMatch: null,
      onNoMatch: null,
    },
  ],
};

// ── Filesystem fallback tests ───────────────────────────────────────────────

describe('rulesStore — filesystem fallback', () => {
  let tmpFile;

  beforeEach(() => {
    // Create a temp rules file
    tmpFile = path.join(os.tmpdir(), `rules-test-${Date.now()}.json`);
    fs.writeFileSync(tmpFile, JSON.stringify(sampleRules), 'utf8');
  });

  afterEach(() => {
    try { fs.unlinkSync(tmpFile); } catch {}
  });

  test('getRules reads from file when RULES_BUCKET is not set', async () => {
    const store = loadRulesStore({ RULES_PATH: tmpFile });
    const rules = await store.getRules();

    expect(rules).toEqual(sampleRules);
    expect(rules.version).toBe('v2');
    expect(rules.entryNode).toBe('CHECK_COMPLAINT');
    expect(rules.nodes).toHaveLength(1);
  });

  test('putRules writes to file when RULES_BUCKET is not set', async () => {
    const store = loadRulesStore({ RULES_PATH: tmpFile });

    const updatedRules = {
      ...sampleRules,
      entryNode: 'CHECK_BOUNCE',
    };
    await store.putRules(updatedRules);

    // Read back from filesystem
    const content = JSON.parse(fs.readFileSync(tmpFile, 'utf8'));
    expect(content.entryNode).toBe('CHECK_BOUNCE');
  });

  test('putRules rejects invalid rules (missing version)', async () => {
    const store = loadRulesStore({ RULES_PATH: tmpFile });

    await expect(
      store.putRules({ entryNode: 'X', nodes: [] })
    ).rejects.toThrow(/Invalid rules JSON/);
  });

  test('putRules rejects invalid rules (missing nodes)', async () => {
    const store = loadRulesStore({ RULES_PATH: tmpFile });

    await expect(
      store.putRules({ version: 'v2', entryNode: 'X' })
    ).rejects.toThrow(/Invalid rules JSON/);
  });

  test('putRules rejects null input', async () => {
    const store = loadRulesStore({ RULES_PATH: tmpFile });

    await expect(store.putRules(null)).rejects.toThrow(/Invalid rules JSON/);
  });
});

// ── In-memory cache tests ───────────────────────────────────────────────────

describe('rulesStore — in-memory cache', () => {
  let tmpFile;

  beforeEach(() => {
    tmpFile = path.join(os.tmpdir(), `rules-cache-${Date.now()}.json`);
    fs.writeFileSync(tmpFile, JSON.stringify(sampleRules), 'utf8');
  });

  afterEach(() => {
    try { fs.unlinkSync(tmpFile); } catch {}
  });

  test('second getRules returns cached result without re-reading file', async () => {
    const store = loadRulesStore({ RULES_PATH: tmpFile });

    const rules1 = await store.getRules();
    expect(rules1.version).toBe('v2');

    // Modify the file on disk after the first read
    const modified = { ...sampleRules, version: 'v3' };
    fs.writeFileSync(tmpFile, JSON.stringify(modified), 'utf8');

    // Second call should return cached v2, not the updated v3
    const rules2 = await store.getRules();
    expect(rules2.version).toBe('v2');

    // Same object reference (cache hit)
    expect(rules1).toBe(rules2);
  });

  test('cache is cleared after putRules', async () => {
    const store = loadRulesStore({ RULES_PATH: tmpFile });

    // Populate cache
    const rules1 = await store.getRules();
    expect(rules1.version).toBe('v2');

    // Write updated rules
    const updated = { ...sampleRules, version: 'v3' };
    await store.putRules(updated);

    // Next getRules should read from file (now v3)
    const rules2 = await store.getRules();
    expect(rules2.version).toBe('v3');
  });

  test('clearCache forces re-read from file', async () => {
    const store = loadRulesStore({ RULES_PATH: tmpFile });

    // Populate cache
    const rules1 = await store.getRules();
    expect(rules1.version).toBe('v2');

    // Modify on disk
    const modified = { ...sampleRules, version: 'v4' };
    fs.writeFileSync(tmpFile, JSON.stringify(modified), 'utf8');

    // Clear cache manually
    store.clearCache();

    // Should now read v4 from disk
    const rules2 = await store.getRules();
    expect(rules2.version).toBe('v4');
  });
});

// ── S3 path tests ───────────────────────────────────────────────────────────

describe('rulesStore — S3 path', () => {

  test('getRules reads from S3 when RULES_BUCKET is configured', async () => {
    // Mock the S3 client
    const mockSend = jest.fn().mockResolvedValue({
      Body: {
        transformToString: () => Promise.resolve(JSON.stringify(sampleRules)),
      },
    });

    jest.mock('@aws-sdk/client-s3', () => ({
      S3Client: jest.fn().mockImplementation(() => ({ send: mockSend })),
      GetObjectCommand: jest.fn().mockImplementation((params) => params),
      PutObjectCommand: jest.fn().mockImplementation((params) => params),
    }));

    const store = loadRulesStore({
      RULES_BUCKET: 'my-rules-bucket',
      RULES_KEY: 'v2/rules.json',
    });

    const rules = await store.getRules();

    expect(rules).toEqual(sampleRules);
    expect(mockSend).toHaveBeenCalledTimes(1);
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        Bucket: 'my-rules-bucket',
        Key: 'v2/rules.json',
      })
    );
  });

  test('putRules writes to S3 when RULES_BUCKET is configured', async () => {
    const mockSend = jest.fn()
      .mockResolvedValueOnce({
        Body: {
          transformToString: () => Promise.resolve(JSON.stringify(sampleRules)),
        },
      })
      .mockResolvedValueOnce({})  // putRules response
      .mockResolvedValueOnce({    // getRules after put
        Body: {
          transformToString: () => Promise.resolve(JSON.stringify({ ...sampleRules, version: 'v3' })),
        },
      });

    jest.mock('@aws-sdk/client-s3', () => ({
      S3Client: jest.fn().mockImplementation(() => ({ send: mockSend })),
      GetObjectCommand: jest.fn().mockImplementation((params) => params),
      PutObjectCommand: jest.fn().mockImplementation((params) => params),
    }));

    const store = loadRulesStore({
      RULES_BUCKET: 'my-rules-bucket',
      RULES_KEY: 'v2/rules.json',
    });

    // First populate the cache
    await store.getRules();

    // Write updated rules
    const updated = { ...sampleRules, version: 'v3' };
    await store.putRules(updated);

    // Verify PutObjectCommand was sent
    expect(mockSend).toHaveBeenCalledTimes(2);
    expect(mockSend).toHaveBeenLastCalledWith(
      expect.objectContaining({
        Bucket: 'my-rules-bucket',
        Key: 'v2/rules.json',
        Body: JSON.stringify(updated, null, 2),
        ContentType: 'application/json',
      })
    );
  });
});
