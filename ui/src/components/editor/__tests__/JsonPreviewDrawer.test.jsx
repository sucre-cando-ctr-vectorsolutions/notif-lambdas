import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import JsonPreviewDrawer from '../JsonPreviewDrawer'

describe('JsonPreviewDrawer', () => {
  const mockState = {
    rulesVersion: 'v2',
    entryNode: 'A',
    nodes: [
      {
        id: 'A',
        type: 'decision',
        position: { x: 100, y: 100 },
        data: {
          id: 'A', description: 'Test', cause: 'COMPLAINT', matchMode: 'any',
          eventFilter: [], conditions: [], nodeKind: 'main',
        },
      },
    ],
    edges: [],
  }

  it('renders the drawer title', () => {
    render(<JsonPreviewDrawer state={mockState} onClose={vi.fn()} />)
    expect(screen.getByText('rules.json Preview')).toBeInTheDocument()
  })

  it('renders serialized JSON', () => {
    render(<JsonPreviewDrawer state={mockState} onClose={vi.fn()} />)
    // Should show the version in the JSON output
    expect(screen.getByText(/"version": "v2"/)).toBeInTheDocument()
  })

  it('calls onClose when close button is clicked', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<JsonPreviewDrawer state={mockState} onClose={onClose} />)

    // There's a backdrop and a close button with X icon
    const buttons = screen.getAllByRole('button')
    const closeBtn = buttons.find(b => b.querySelector('svg'))
    await user.click(closeBtn)

    expect(onClose).toHaveBeenCalled()
  })

  it('calls onClose when backdrop is clicked', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<JsonPreviewDrawer state={mockState} onClose={onClose} />)

    // The backdrop is the first child div with bg-black/30
    const backdrop = document.querySelector('.bg-black\\/30')
    await user.click(backdrop)

    expect(onClose).toHaveBeenCalled()
  })

  it('renders Copy button', () => {
    render(<JsonPreviewDrawer state={mockState} onClose={vi.fn()} />)
    expect(screen.getByText('Copy')).toBeInTheDocument()
  })

  it('attempts to copy JSON to clipboard on Copy click', async () => {
    const user = userEvent.setup()
    const writeTextSpy = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextSpy },
      writable: true,
      configurable: true,
    })

    render(<JsonPreviewDrawer state={mockState} onClose={vi.fn()} />)
    await user.click(screen.getByText('Copy'))

    expect(writeTextSpy).toHaveBeenCalledWith(expect.stringContaining('"version": "v2"'))
  })

  it('renders the JSON content with proper formatting', () => {
    render(<JsonPreviewDrawer state={mockState} onClose={vi.fn()} />)

    const pre = document.querySelector('pre')
    expect(pre).toBeTruthy()
    const json = JSON.parse(pre.textContent)
    expect(json.version).toBe('v2')
    expect(json.entryNode).toBe('A')
    expect(json.nodes).toHaveLength(1)
  })
})
