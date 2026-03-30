import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import MessagesTable from '../MessagesTable'
import { mockMessages, mockPagination } from '../../test/fixtures'

describe('MessagesTable', () => {
  it('returns null when messages is null', () => {
    const { container } = render(
      <MessagesTable messages={null} pagination={null} onSelect={vi.fn()} onPageChange={vi.fn()} />
    )
    expect(container.firstChild).toBeNull()
  })

  it('shows empty state when messages array is empty', () => {
    render(
      <MessagesTable messages={[]} pagination={null} onSelect={vi.fn()} onPageChange={vi.fn()} />
    )
    expect(screen.getByText('No messages found')).toBeInTheDocument()
    expect(screen.getByText('Try adjusting your search filters')).toBeInTheDocument()
  })

  it('renders message rows with correct data', () => {
    render(
      <MessagesTable
        messages={mockMessages}
        pagination={mockPagination}
        onSelect={vi.fn()}
        onPageChange={vi.fn()}
      />
    )

    expect(screen.getByText('msg-001')).toBeInTheDocument()
    expect(screen.getByText('alice@example.com')).toBeInTheDocument()
    expect(screen.getByText('Welcome email')).toBeInTheDocument()
    expect(screen.getByText('DELIVERY')).toBeInTheDocument()

    expect(screen.getByText('msg-002')).toBeInTheDocument()
    expect(screen.getByText('bob@example.com')).toBeInTheDocument()
    expect(screen.getByText('BOUNCE')).toBeInTheDocument()
  })

  it('displays message count', () => {
    render(
      <MessagesTable
        messages={mockMessages}
        pagination={mockPagination}
        onSelect={vi.fn()}
        onPageChange={vi.fn()}
      />
    )
    expect(screen.getByText('3 messages found')).toBeInTheDocument()
  })

  it('shows singular "message" when count is 1', () => {
    render(
      <MessagesTable
        messages={[mockMessages[0]]}
        pagination={{ page: 1, totalCount: 1, hasNextPage: false }}
        onSelect={vi.fn()}
        onPageChange={vi.fn()}
      />
    )
    expect(screen.getByText('1 message found')).toBeInTheDocument()
  })

  it('shows page number from pagination', () => {
    render(
      <MessagesTable
        messages={mockMessages}
        pagination={{ ...mockPagination, page: 2, hasNextPage: true }}
        onSelect={vi.fn()}
        onPageChange={vi.fn()}
      />
    )
    expect(screen.getByText('Page 2')).toBeInTheDocument()
  })

  it('calls onSelect when a row is clicked', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()

    render(
      <MessagesTable
        messages={mockMessages}
        pagination={mockPagination}
        onSelect={onSelect}
        onPageChange={vi.fn()}
      />
    )

    await user.click(screen.getByText('msg-001'))
    expect(onSelect).toHaveBeenCalledWith(mockMessages[0])
  })

  it('highlights selected row', () => {
    render(
      <MessagesTable
        messages={mockMessages}
        pagination={mockPagination}
        selectedId="msg-001"
        onSelect={vi.fn()}
        onPageChange={vi.fn()}
      />
    )

    const selectedRow = screen.getByText('msg-001').closest('tr')
    expect(selectedRow.className).toContain('bg-blue-50')
  })

  it('shows pagination controls when hasNextPage or page > 1', () => {
    render(
      <MessagesTable
        messages={mockMessages}
        pagination={{ page: 2, totalCount: 40, hasNextPage: true }}
        onSelect={vi.fn()}
        onPageChange={vi.fn()}
      />
    )

    expect(screen.getByText('Previous')).toBeInTheDocument()
    expect(screen.getByText('Next')).toBeInTheDocument()
  })

  it('disables Previous button on page 1', () => {
    render(
      <MessagesTable
        messages={mockMessages}
        pagination={{ page: 1, totalCount: 40, hasNextPage: true }}
        onSelect={vi.fn()}
        onPageChange={vi.fn()}
      />
    )

    const prevBtn = screen.getByText('Previous').closest('button')
    expect(prevBtn).toBeDisabled()
  })

  it('disables Next button when no next page', () => {
    render(
      <MessagesTable
        messages={mockMessages}
        pagination={{ page: 2, totalCount: 3, hasNextPage: false }}
        onSelect={vi.fn()}
        onPageChange={vi.fn()}
      />
    )

    const nextBtn = screen.getByText('Next').closest('button')
    expect(nextBtn).toBeDisabled()
  })

  it('calls onPageChange with correct page numbers', async () => {
    const user = userEvent.setup()
    const onPageChange = vi.fn()

    render(
      <MessagesTable
        messages={mockMessages}
        pagination={{ page: 2, totalCount: 60, hasNextPage: true }}
        onSelect={vi.fn()}
        onPageChange={onPageChange}
      />
    )

    await user.click(screen.getByText('Previous'))
    expect(onPageChange).toHaveBeenCalledWith(1)

    await user.click(screen.getByText('Next'))
    expect(onPageChange).toHaveBeenCalledWith(3)
  })

  it('hides pagination when page is 1 and no next page', () => {
    render(
      <MessagesTable
        messages={mockMessages}
        pagination={{ page: 1, totalCount: 3, hasNextPage: false }}
        onSelect={vi.fn()}
        onPageChange={vi.fn()}
      />
    )

    expect(screen.queryByText('Previous')).not.toBeInTheDocument()
    expect(screen.queryByText('Next')).not.toBeInTheDocument()
  })

  it('shows status column only when messages have status', () => {
    const noStatusMessages = mockMessages.map(({ status, ...m }) => m)
    render(
      <MessagesTable
        messages={noStatusMessages}
        pagination={mockPagination}
        onSelect={vi.fn()}
        onPageChange={vi.fn()}
      />
    )

    expect(screen.queryByText('Status')).not.toBeInTheDocument()
  })

  it('shows date column only when messages have lastEventAt', () => {
    const noDateMessages = mockMessages.map(({ lastEventAt, ...m }) => m)
    render(
      <MessagesTable
        messages={noDateMessages}
        pagination={mockPagination}
        onSelect={vi.fn()}
        onPageChange={vi.fn()}
      />
    )

    expect(screen.queryByText('Date')).not.toBeInTheDocument()
  })

  it('uses messages.length as count when pagination.totalCount is absent', () => {
    render(
      <MessagesTable
        messages={mockMessages}
        pagination={{ page: 1, hasNextPage: false }}
        onSelect={vi.fn()}
        onPageChange={vi.fn()}
      />
    )
    expect(screen.getByText('3 messages found')).toBeInTheDocument()
  })

  it('shows dash for missing recipient and subject', () => {
    const messages = [{ id: 'msg-x' }]
    render(
      <MessagesTable
        messages={messages}
        pagination={null}
        onSelect={vi.fn()}
        onPageChange={vi.fn()}
      />
    )
    // Two dashes: one for recipient, one for subject
    const dashes = screen.getAllByText('—')
    expect(dashes.length).toBeGreaterThanOrEqual(2)
  })
})
