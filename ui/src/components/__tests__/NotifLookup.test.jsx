import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import NotifLookup from '../NotifLookup'
import supportApiService from '../../services/supportApiService'
import { mockMessages, mockPagination, mockTimelineData } from '../../test/fixtures'

vi.mock('../../services/supportApiService')

function renderNotifLookup() {
  return render(
    <MemoryRouter>
      <NotifLookup />
    </MemoryRouter>
  )
}

describe('NotifLookup', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders the initial layout with search form and empty state', () => {
    renderNotifLookup()

    expect(screen.getByText('Search Messages')).toBeInTheDocument()
    expect(screen.getByText('Use the search form to find messages')).toBeInTheDocument()
  })

  it('shows loading state during search', async () => {
    const user = userEvent.setup()
    supportApiService.searchMessages.mockReturnValue(new Promise(() => {})) // never resolves

    renderNotifLookup()
    await user.click(screen.getByText('Search'))

    expect(screen.getByText('Searching messages…')).toBeInTheDocument()
  })

  it('displays search results after successful search', async () => {
    const user = userEvent.setup()
    supportApiService.searchMessages.mockResolvedValue({
      messages: mockMessages,
      pagination: mockPagination,
    })

    renderNotifLookup()
    await user.click(screen.getByText('Search'))

    await waitFor(() => {
      expect(screen.getByText('msg-001')).toBeInTheDocument()
    })
    expect(screen.getByText('3 messages found')).toBeInTheDocument()
  })

  it('shows error when search fails', async () => {
    const user = userEvent.setup()
    supportApiService.searchMessages.mockRejectedValue(new Error('Server error'))

    renderNotifLookup()
    await user.click(screen.getByText('Search'))

    await waitFor(() => {
      expect(screen.getByText('Server error')).toBeInTheDocument()
    })
  })

  it('loads timeline when a message is selected', async () => {
    const user = userEvent.setup()
    supportApiService.searchMessages.mockResolvedValue({
      messages: mockMessages,
      pagination: mockPagination,
    })
    supportApiService.getTimeline.mockResolvedValue(mockTimelineData)

    renderNotifLookup()
    await user.click(screen.getByText('Search'))

    await waitFor(() => {
      expect(screen.getByText('msg-001')).toBeInTheDocument()
    })

    await user.click(screen.getByText('msg-001'))

    await waitFor(() => {
      expect(screen.getByText('Message Timeline')).toBeInTheDocument()
      expect(screen.getByText('DELIVERED')).toBeInTheDocument()
    })

    expect(supportApiService.getTimeline).toHaveBeenCalledWith(
      expect.objectContaining({
        messageId: 'msg-001',
        classifierVersion: 'v2',
      })
    )
  })

  it('shows timeline error when timeline fetch fails', async () => {
    const user = userEvent.setup()
    supportApiService.searchMessages.mockResolvedValue({
      messages: mockMessages,
      pagination: mockPagination,
    })
    supportApiService.getTimeline.mockRejectedValue(new Error('Timeline failed'))

    renderNotifLookup()
    await user.click(screen.getByText('Search'))

    await waitFor(() => expect(screen.getByText('msg-001')).toBeInTheDocument())

    await user.click(screen.getByText('msg-001'))

    await waitFor(() => {
      expect(screen.getByText('Timeline failed')).toBeInTheDocument()
    })
  })

  it('closes timeline panel', async () => {
    const user = userEvent.setup()
    supportApiService.searchMessages.mockResolvedValue({
      messages: mockMessages,
      pagination: mockPagination,
    })
    supportApiService.getTimeline.mockResolvedValue(mockTimelineData)

    renderNotifLookup()
    await user.click(screen.getByText('Search'))

    await waitFor(() => expect(screen.getByText('msg-001')).toBeInTheDocument())
    await user.click(screen.getByText('msg-001'))

    await waitFor(() => expect(screen.getByText('Message Timeline')).toBeInTheDocument())

    // Close the timeline
    const closeBtn = screen.getByText('Message Timeline').closest('div').querySelector('button')
    await user.click(closeBtn)

    await waitFor(() => {
      expect(screen.queryByText('Message Timeline')).not.toBeInTheDocument()
    })
  })

  it('handles page change', async () => {
    const user = userEvent.setup()
    supportApiService.searchMessages
      .mockResolvedValueOnce({ messages: mockMessages, pagination: { page: 1, totalCount: 40, hasNextPage: true } })
      .mockResolvedValueOnce({ messages: [mockMessages[0]], pagination: { page: 2, totalCount: 40, hasNextPage: false } })

    renderNotifLookup()
    await user.click(screen.getByText('Search'))

    await waitFor(() => expect(screen.getByText('Next')).toBeInTheDocument())

    await user.click(screen.getByText('Next'))

    await waitFor(() => {
      expect(supportApiService.searchMessages).toHaveBeenCalledTimes(2)
      expect(supportApiService.searchMessages).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 2 })
      )
    })
  })

  it('clears previous results on new search', async () => {
    const user = userEvent.setup()
    supportApiService.searchMessages
      .mockResolvedValueOnce({ messages: mockMessages, pagination: mockPagination })
      .mockResolvedValueOnce({ messages: [], pagination: null })

    renderNotifLookup()
    await user.click(screen.getByText('Search'))

    await waitFor(() => expect(screen.getByText('msg-001')).toBeInTheDocument())

    await user.click(screen.getByText('Search'))

    await waitFor(() => {
      expect(screen.queryByText('msg-001')).not.toBeInTheDocument()
      expect(screen.getByText('No messages found')).toBeInTheDocument()
    })
  })

  it('re-fetches timeline when classifier version changes', async () => {
    const user = userEvent.setup()
    supportApiService.searchMessages.mockResolvedValue({
      messages: mockMessages,
      pagination: mockPagination,
    })
    supportApiService.getTimeline.mockResolvedValue(mockTimelineData)

    renderNotifLookup()
    await user.click(screen.getByText('Search'))

    await waitFor(() => expect(screen.getByText('msg-001')).toBeInTheDocument())
    await user.click(screen.getByText('msg-001'))

    await waitFor(() => expect(screen.getByText('Message Timeline')).toBeInTheDocument())

    // Change classifier version
    await user.click(screen.getByText('Show advanced filters'))
    await user.click(screen.getByText('v1 — Rule-based'))

    await waitFor(() => {
      // Should be called again with v1
      const calls = supportApiService.getTimeline.mock.calls
      const lastCall = calls[calls.length - 1]
      expect(lastCall[0]).toEqual(expect.objectContaining({ classifierVersion: 'v1' }))
    })
  })

  it('renders Header component', () => {
    renderNotifLookup()
    expect(screen.getByText('Lookup SafeLMS Emails')).toBeInTheDocument()
  })
})
