import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import TimelinePanel from '../TimelinePanel'
import { mockTimelineData, mockBounceTimelineData } from '../../test/fixtures'

describe('TimelinePanel', () => {
  it('returns null when no data, not loading, and no error', () => {
    const { container } = render(
      <TimelinePanel data={null} loading={false} error={null} onClose={vi.fn()} />
    )
    expect(container.firstChild).toBeNull()
  })

  it('shows loading state', () => {
    render(<TimelinePanel data={null} loading={true} error={null} onClose={vi.fn()} />)
    expect(screen.getByText('Loading timeline…')).toBeInTheDocument()
  })

  it('shows error state', () => {
    render(<TimelinePanel data={null} loading={false} error="Network error" onClose={vi.fn()} />)
    expect(screen.getByText('Network error')).toBeInTheDocument()
  })

  it('renders the panel header with close button', () => {
    render(<TimelinePanel data={mockTimelineData} loading={false} error={null} onClose={vi.fn()} />)
    expect(screen.getByText('Message Timeline')).toBeInTheDocument()
  })

  it('calls onClose when close button is clicked', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()

    render(<TimelinePanel data={mockTimelineData} loading={false} error={null} onClose={onClose} />)

    // The X button is inside the header
    const closeBtn = screen.getByText('Message Timeline').closest('div').querySelector('button')
    await user.click(closeBtn)
    expect(onClose).toHaveBeenCalled()
  })

  it('displays message details', () => {
    render(<TimelinePanel data={mockTimelineData} loading={false} error={null} onClose={vi.fn()} />)

    expect(screen.getByText('msg-001')).toBeInTheDocument()
    expect(screen.getByText('tenant-seed')).toBeInTheDocument()
    expect(screen.getByText('alice@example.com')).toBeInTheDocument()
    expect(screen.getByText('user-123')).toBeInTheDocument()
    expect(screen.getByText('Welcome email')).toBeInTheDocument()
    expect(screen.getByText('app-001')).toBeInTheDocument()
  })

  it('displays classification info', () => {
    render(<TimelinePanel data={mockTimelineData} loading={false} error={null} onClose={vi.fn()} />)

    expect(screen.getByText('DELIVERED')).toBeInTheDocument()
    expect(screen.getByText('Confidence: 95%')).toBeInTheDocument()
    expect(screen.getByText('Message was successfully delivered.')).toBeInTheDocument()
    expect(screen.getByText('v2')).toBeInTheDocument()
  })

  it('displays next steps', () => {
    render(<TimelinePanel data={mockTimelineData} loading={false} error={null} onClose={vi.fn()} />)
    expect(screen.getByText('No action needed')).toBeInTheDocument()
  })

  it('displays classification basis', () => {
    render(<TimelinePanel data={mockTimelineData} loading={false} error={null} onClose={vi.fn()} />)
    expect(screen.getByText('Basis: DELIVERY event present')).toBeInTheDocument()
  })

  it('displays raw diagnostic', () => {
    render(<TimelinePanel data={mockTimelineData} loading={false} error={null} onClose={vi.fn()} />)
    expect(screen.getByText('250 OK')).toBeInTheDocument()
  })

  it('renders timeline events', () => {
    render(<TimelinePanel data={mockTimelineData} loading={false} error={null} onClose={vi.fn()} />)

    expect(screen.getByText('SUBMITTED')).toBeInTheDocument()
    expect(screen.getByText('DELIVERY')).toBeInTheDocument()
  })

  it('renders bounce details (bounceType, diagnosticCode)', () => {
    render(<TimelinePanel data={mockBounceTimelineData} loading={false} error={null} onClose={vi.fn()} />)

    expect(screen.getByText('BOUNCE_HARD')).toBeInTheDocument()
    // bounceType is rendered as "Bounce type: Permanent · Code: 5.1.1"
    expect(screen.getByText(/Bounce type:/)).toBeInTheDocument()
    // Multiple elements contain "Permanent" (explanation + bounce type span)
    const permanentElements = screen.getAllByText(/Permanent/)
    expect(permanentElements.length).toBeGreaterThanOrEqual(1)
    // diagnosticCode shown in mono section and rawDiagnostic
    const diagElements = screen.getAllByText('smtp;550 5.1.1 User unknown')
    expect(diagElements.length).toBeGreaterThanOrEqual(1)
  })

  it('displays multiple next steps for bounce classification', () => {
    render(<TimelinePanel data={mockBounceTimelineData} loading={false} error={null} onClose={vi.fn()} />)

    expect(screen.getByText('Remove recipient from list')).toBeInTheDocument()
    expect(screen.getByText('Verify address')).toBeInTheDocument()
  })

  it('rounds confidence to nearest integer', () => {
    const data = {
      ...mockTimelineData,
      overallClassification: { ...mockTimelineData.overallClassification, confidence: 0.876 },
    }
    render(<TimelinePanel data={data} loading={false} error={null} onClose={vi.fn()} />)
    expect(screen.getByText('Confidence: 88%')).toBeInTheDocument()
  })

  it('shows 0% confidence when confidence is 0', () => {
    const data = {
      ...mockTimelineData,
      overallClassification: { ...mockTimelineData.overallClassification, confidence: 0 },
    }
    render(<TimelinePanel data={data} loading={false} error={null} onClose={vi.fn()} />)
    expect(screen.getByText('Confidence: 0%')).toBeInTheDocument()
  })

  it('renders without classification block when absent', () => {
    const data = { message: mockTimelineData.message, timeline: mockTimelineData.timeline }
    render(<TimelinePanel data={data} loading={false} error={null} onClose={vi.fn()} />)

    expect(screen.queryByText('Confidence:')).not.toBeInTheDocument()
    // Events should still render
    expect(screen.getByText('SUBMITTED')).toBeInTheDocument()
  })

  it('renders without message block when absent', () => {
    const data = { overallClassification: mockTimelineData.overallClassification, timeline: [] }
    render(<TimelinePanel data={data} loading={false} error={null} onClose={vi.fn()} />)

    expect(screen.getByText('DELIVERED')).toBeInTheDocument()
  })

  it('handles data with empty timeline', () => {
    const data = { message: mockTimelineData.message, overallClassification: mockTimelineData.overallClassification, timeline: [] }
    render(<TimelinePanel data={data} loading={false} error={null} onClose={vi.fn()} />)

    expect(screen.queryByText('Events')).not.toBeInTheDocument()
  })
})
