import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import rulesApiService from '../rulesApiService'

describe('rulesApiService', () => {
  let fetchSpy

  beforeEach(() => {
    fetchSpy = vi.spyOn(globalThis, 'fetch')
  })

  afterEach(() => {
    fetchSpy.mockRestore()
  })

  describe('getRules', () => {
    it('fetches rules via GET', async () => {
      const data = { version: 'v2', entryNode: 'A', nodes: [], contributingNodes: [] }
      fetchSpy.mockResolvedValue({ ok: true, json: () => Promise.resolve(data) })

      const result = await rulesApiService.getRules()

      expect(fetchSpy).toHaveBeenCalledWith(expect.stringContaining('/rules'))
      expect(result).toEqual(data)
    })

    it('throws on non-ok response with error message', async () => {
      fetchSpy.mockResolvedValue({
        ok: false, status: 500,
        json: () => Promise.resolve({ error: { message: 'Internal error' } }),
      })

      await expect(rulesApiService.getRules()).rejects.toThrow('Internal error')
    })

    it('throws generic error when no error message', async () => {
      fetchSpy.mockResolvedValue({
        ok: false, status: 503,
        json: () => Promise.resolve({}),
      })

      await expect(rulesApiService.getRules()).rejects.toThrow('Request failed: 503')
    })
  })

  describe('putRules', () => {
    it('sends PUT request with JSON body', async () => {
      const rules = { version: 'v2', entryNode: 'A', nodes: [], contributingNodes: [] }
      fetchSpy.mockResolvedValue({ ok: true, json: () => Promise.resolve(rules) })

      const result = await rulesApiService.putRules(rules)

      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining('/rules'),
        expect.objectContaining({
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(rules),
        }),
      )
      expect(result).toEqual(rules)
    })

    it('throws on non-ok response', async () => {
      fetchSpy.mockResolvedValue({
        ok: false, status: 422,
        json: () => Promise.resolve({ error: { message: 'Validation failed' } }),
      })

      await expect(rulesApiService.putRules({})).rejects.toThrow('Validation failed')
    })
  })
})
