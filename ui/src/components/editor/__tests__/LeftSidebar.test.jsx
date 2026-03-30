import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import LeftSidebar from '../LeftSidebar'

describe('LeftSidebar', () => {
  const defaultProps = {
    entryNode: '',
    allNodeIds: ['NODE_A', 'NODE_B'],
    onAddNode: vi.fn(),
    onSetEntryNode: vi.fn(),
  }

  function renderSidebar(props = {}) {
    return render(<LeftSidebar {...defaultProps} {...props} />)
  }

  it('renders the Node Palette title', () => {
    renderSidebar()
    expect(screen.getByText('Node Palette')).toBeInTheDocument()
  })

  it('renders all three node type cards', () => {
    renderSidebar()
    expect(screen.getByText('Decision node')).toBeInTheDocument()
    expect(screen.getByText('Branch node')).toBeInTheDocument()
    expect(screen.getByText('Contributing node')).toBeInTheDocument()
  })

  it('renders node descriptions', () => {
    renderSidebar()
    expect(screen.getByText('Main chain — cause + next')).toBeInTheDocument()
    expect(screen.getByText('Main chain — onMatch / onNoMatch routing')).toBeInTheDocument()
    expect(screen.getByText('Independent pass — adds context')).toBeInTheDocument()
  })

  it('calls onAddNode with generated node when + button is clicked', async () => {
    const user = userEvent.setup()
    const onAddNode = vi.fn()
    renderSidebar({ onAddNode })

    const addButtons = screen.getAllByTitle(/^Add /)
    await user.click(addButtons[0]) // Add Decision node

    expect(onAddNode).toHaveBeenCalledWith(
      expect.objectContaining({
        id: expect.stringContaining('DECISION_'),
        type: 'decision',
        position: { x: 200, y: 200 },
        data: expect.objectContaining({ nodeKind: 'main' }),
      })
    )
  })

  it('calls onAddNode for branch node', async () => {
    const user = userEvent.setup()
    const onAddNode = vi.fn()
    renderSidebar({ onAddNode })

    await user.click(screen.getByTitle('Add Branch node'))

    expect(onAddNode).toHaveBeenCalledWith(
      expect.objectContaining({
        id: expect.stringContaining('BRANCH_'),
        type: 'branch',
      })
    )
  })

  it('calls onAddNode for contributing node', async () => {
    const user = userEvent.setup()
    const onAddNode = vi.fn()
    renderSidebar({ onAddNode })

    await user.click(screen.getByTitle('Add Contributing node'))

    expect(onAddNode).toHaveBeenCalledWith(
      expect.objectContaining({
        id: expect.stringContaining('CONTRIBUTING_'),
        type: 'contributing',
        data: expect.objectContaining({ nodeKind: 'contributing' }),
      })
    )
  })

  it('renders entry node selector with node IDs', () => {
    renderSidebar()
    expect(screen.getByText('Entry node')).toBeInTheDocument()

    const select = screen.getByDisplayValue('— select —')
    expect(select).toBeInTheDocument()
  })

  it('calls onSetEntryNode when entry is changed', async () => {
    const user = userEvent.setup()
    const onSetEntryNode = vi.fn()
    renderSidebar({ onSetEntryNode })

    await user.selectOptions(screen.getByDisplayValue('— select —'), 'NODE_A')
    expect(onSetEntryNode).toHaveBeenCalledWith('NODE_A')
  })

  it('shows green check when entry node is set', () => {
    renderSidebar({ entryNode: 'NODE_A' })
    expect(screen.getByText('✓ NODE_A')).toBeInTheDocument()
  })

  it('does not show green check when no entry node', () => {
    renderSidebar({ entryNode: '' })
    expect(screen.queryByText(/✓/)).not.toBeInTheDocument()
  })

  it('node cards are draggable', () => {
    renderSidebar()
    const draggables = document.querySelectorAll('[draggable="true"]')
    expect(draggables.length).toBe(3)
  })

  it('sets drag data on dragStart', () => {
    renderSidebar()
    const draggable = document.querySelectorAll('[draggable="true"]')[0]

    const setData = vi.fn()
    const event = new Event('dragstart', { bubbles: true })
    Object.defineProperty(event, 'dataTransfer', {
      value: { setData, effectAllowed: '' },
    })
    draggable.dispatchEvent(event)

    expect(setData).toHaveBeenCalledWith('application/x-node-type', expect.any(String))
    const parsed = JSON.parse(setData.mock.calls[0][1])
    expect(parsed.type).toBe('decision')
  })
})
