import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import supportApiService from '../supportApiService'

describe('supportApiService', () => {
  let fetchSpy

  beforeEach(() => {
    fetchSpy = vi.spyOn(globalThis, 'fetch')
  })

  afterEach(() => {
    fetchSpy.mockRestore()
  })

  describe('searchMessages', () => {
    it('makes GET request with correct query params', async () => {
      const responseData = { messages: [{ id: 'msg-1' }], pagination: { page: 1 } }
      fetchSpy.mockResolvedValue({ ok: true, json: () => Promise.resolve(responseData) })

      const result = await supportApiService.searchMessages({
        externalTenantId: 'tenant-seed',
        applicationId: 'app-001',
        year: 2026,
        month: 3,
      })

      const url = fetchSpy.mock.calls[0][0]
      expect(url).toContain('/messages/search?')
      expect(url).toContain('externalTenantId=tenant-seed')
      expect(url).toContain('applicationId=app-001')
      expect(url).toContain('year=2026')
      expect(url).toContain('month=3')
      expect(result).toEqual(responseData)
    })

    it('includes recipients param when provided', async () => {
      fetchSpy.mockResolvedValue({ ok: true, json: () => Promise.resolve({}) })

      await supportApiService.searchMessages({
        externalTenantId: 'tenant-seed', year: 2026, month: 3,
        recipients: 'alice@example.com, bob@example.com',
      })

      const url = fetchSpy.mock.calls[0][0]
      expect(url).toContain('recipients=alice%40example.com')
    })

    it('appends multiple statuses', async () => {
      fetchSpy.mockResolvedValue({ ok: true, json: () => Promise.resolve({}) })

      await supportApiService.searchMessages({
        externalTenantId: 'tenant-seed', year: 2026, month: 3,
        statuses: ['BOUNCE', 'COMPLAINT'],
      })

      const url = fetchSpy.mock.calls[0][0]
      expect(url).toContain('statuses=BOUNCE')
      expect(url).toContain('statuses=COMPLAINT')
    })

    it('includes page param only when > 1', async () => {
      fetchSpy.mockResolvedValue({ ok: true, json: () => Promise.resolve({}) })

      await supportApiService.searchMessages({
        externalTenantId: 'tenant-seed', year: 2026, month: 3, page: 1,
      })
      expect(fetchSpy.mock.calls[0][0]).not.toContain('page=')

      await supportApiService.searchMessages({
        externalTenantId: 'tenant-seed', year: 2026, month: 3, page: 2,
      })
      expect(fetchSpy.mock.calls[1][0]).toContain('page=2')
    })

    it('includes pageSize only when not default (20)', async () => {
      fetchSpy.mockResolvedValue({ ok: true, json: () => Promise.resolve({}) })

      await supportApiService.searchMessages({
        externalTenantId: 'tenant-seed', year: 2026, month: 3, pageSize: 20,
      })
      expect(fetchSpy.mock.calls[0][0]).not.toContain('pageSize=')

      await supportApiService.searchMessages({
        externalTenantId: 'tenant-seed', year: 2026, month: 3, pageSize: 50,
      })
      expect(fetchSpy.mock.calls[1][0]).toContain('pageSize=50')
    })

    it('includes sender and date params', async () => {
      fetchSpy.mockResolvedValue({ ok: true, json: () => Promise.resolve({}) })

      await supportApiService.searchMessages({
        externalTenantId: 'tenant-seed', year: 2026, month: 3,
        sender: 'noreply@example.com',
        dateFrom: '2026-03-01T00:00:00Z',
        dateTo: '2026-03-31T23:59:59Z',
      })

      const url = fetchSpy.mock.calls[0][0]
      expect(url).toContain('sender=noreply%40example.com')
      expect(url).toContain('dateFrom=')
      expect(url).toContain('dateTo=')
    })

    it('omits optional params when falsy', async () => {
      fetchSpy.mockResolvedValue({ ok: true, json: () => Promise.resolve({}) })

      await supportApiService.searchMessages({
        externalTenantId: 'tenant-seed', year: 2026, month: 3,
        applicationId: null, recipients: '', sender: null,
        dateFrom: null, dateTo: null, statuses: [],
      })

      const url = fetchSpy.mock.calls[0][0]
      expect(url).not.toContain('applicationId')
      expect(url).not.toContain('recipients')
      expect(url).not.toContain('sender')
      expect(url).not.toContain('dateFrom')
    })

    it('throws on non-ok response', async () => {
      fetchSpy.mockResolvedValue({
        ok: false,
        status: 400,
        json: () => Promise.resolve({ error: { message: 'Bad request' } }),
      })

      await expect(supportApiService.searchMessages({
        externalTenantId: 'tenant-seed', year: 2026, month: 3,
      })).rejects.toThrow('Bad request')
    })

    it('throws generic message when error has no message', async () => {
      fetchSpy.mockResolvedValue({
        ok: false,
        status: 500,
        json: () => Promise.resolve({}),
      })

      await expect(supportApiService.searchMessages({
        externalTenantId: 'tenant-seed', year: 2026, month: 3,
      })).rejects.toThrow('Request failed: 500')
    })
  })

  describe('getTimeline', () => {
    it('makes GET request with messageId in path', async () => {
      const responseData = { message: {}, timeline: [] }
      fetchSpy.mockResolvedValue({ ok: true, json: () => Promise.resolve(responseData) })

      const result = await supportApiService.getTimeline({
        messageId: 'msg-001', year: 2026, month: 3, classifierVersion: 'v2',
      })

      const url = fetchSpy.mock.calls[0][0]
      expect(url).toContain('/messages/msg-001/timeline?')
      expect(url).toContain('year=2026')
      expect(url).toContain('month=3')
      expect(url).toContain('taxonomyVersion=v2')
      expect(result).toEqual(responseData)
    })

    it('encodes messageId in URL path', async () => {
      fetchSpy.mockResolvedValue({ ok: true, json: () => Promise.resolve({}) })

      await supportApiService.getTimeline({
        messageId: 'msg/special', year: 2026, month: 3,
      })

      const url = fetchSpy.mock.calls[0][0]
      expect(url).toContain('msg%2Fspecial')
    })

    it('omits taxonomyVersion when classifierVersion is falsy', async () => {
      fetchSpy.mockResolvedValue({ ok: true, json: () => Promise.resolve({}) })

      await supportApiService.getTimeline({
        messageId: 'msg-001', year: 2026, month: 3, classifierVersion: null,
      })

      const url = fetchSpy.mock.calls[0][0]
      expect(url).not.toContain('taxonomyVersion')
    })

    it('throws on non-ok response', async () => {
      fetchSpy.mockResolvedValue({
        ok: false,
        status: 404,
        json: () => Promise.resolve({ error: { message: 'Not found' } }),
      })

      await expect(supportApiService.getTimeline({
        messageId: 'msg-001', year: 2026, month: 3,
      })).rejects.toThrow('Not found')
    })
  })
})
