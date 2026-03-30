import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import RightInspector from '../RightInspector'

describe('RightInspector', () => {
  const mockNode = {
    id: 'NODE_A',
    type: 'decision',
    data: {
      id: 'NODE_A',
      description: 'Test node',
      cause: 'COMPLAINT',
      matchMode: 'any',
      eventFilter: ['COMPLAINT', 'BOUNCE'],
      conditions: [{ field: 'type', op: 'equals', value: 'COMPLAINT' }],
      next: null,
      onMatch: null,
      onNoMatch: null,
      nodeKind: 'main',
    },
  }

  const mockEdge = {
    id: 'e-A-next-B',
    source: 'NODE_A',
    target: 'NODE_B',
    data: { edgeType: 'next' },
  }

  it('shows placeholder when nothing is selected', () => {
    render(
      <RightInspector
        selectedNode={null}
        selectedEdge={null}
        allNodeIds={[]}
        onUpdateNode={vi.fn()}
      />
    )
    expect(screen.getByText('Click a node or edge to inspect and edit it')).toBeInTheDocument()
  })

  it('shows edge info when edge is selected', () => {
    render(
      <RightInspector
        selectedNode={null}
        selectedEdge={mockEdge}
        allNodeIds={[]}
        onUpdateNode={vi.fn()}
      />
    )

    expect(screen.getByText('Edge')).toBeInTheDocument()
    expect(screen.getByText('NODE_A')).toBeInTheDocument()
    expect(screen.getByText('NODE_B')).toBeInTheDocument()
    expect(screen.getByText('next')).toBeInTheDocument()
  })

  it('shows node inspector with all fields', () => {
    render(
      <RightInspector
        selectedNode={mockNode}
        selectedEdge={null}
        allNodeIds={['NODE_A', 'NODE_B']}
        onUpdateNode={vi.fn()}
      />
    )

    expect(screen.getByText('Decision Node')).toBeInTheDocument()
    expect(screen.getByDisplayValue('NODE_A')).toBeInTheDocument()
    expect(screen.getByDisplayValue('Test node')).toBeInTheDocument()
    // Cause select has value COMPLAINT
    const causeSelect = screen.getAllByRole('combobox').find(s => s.value === 'COMPLAINT')
    expect(causeSelect).toBeTruthy()
  })

  it('shows "Contributing Node" title for contributing nodes', () => {
    const contribNode = {
      ...mockNode,
      data: { ...mockNode.data, nodeKind: 'contributing' },
    }

    render(
      <RightInspector
        selectedNode={contribNode}
        selectedEdge={null}
        allNodeIds={['NODE_A']}
        onUpdateNode={vi.fn()}
      />
    )

    expect(screen.getByText('Contributing Node')).toBeInTheDocument()
  })

  it('hides routing section for contributing nodes', () => {
    const contribNode = {
      ...mockNode,
      data: { ...mockNode.data, nodeKind: 'contributing' },
    }

    render(
      <RightInspector
        selectedNode={contribNode}
        selectedEdge={null}
        allNodeIds={['NODE_A']}
        onUpdateNode={vi.fn()}
      />
    )

    expect(screen.queryByText('Routing')).not.toBeInTheDocument()
  })

  it('shows routing section for main chain nodes', () => {
    render(
      <RightInspector
        selectedNode={mockNode}
        selectedEdge={null}
        allNodeIds={['NODE_A', 'NODE_B']}
        onUpdateNode={vi.fn()}
      />
    )

    expect(screen.getByText('Next (no match fallback)')).toBeInTheDocument()
    expect(screen.getByText('On match (override)')).toBeInTheDocument()
    expect(screen.getByText('On no-match (override)')).toBeInTheDocument()
  })

  it('calls onUpdateNode when ID is changed', async () => {
    const user = userEvent.setup()
    const onUpdateNode = vi.fn()

    render(
      <RightInspector
        selectedNode={mockNode}
        selectedEdge={null}
        allNodeIds={['NODE_A', 'NODE_B']}
        onUpdateNode={onUpdateNode}
      />
    )

    const idInput = screen.getByDisplayValue('NODE_A')
    await user.clear(idInput)
    await user.type(idInput, 'NEW_ID')

    expect(onUpdateNode).toHaveBeenCalled()
    // Should have been called with the old ID and new data
    const lastCall = onUpdateNode.mock.calls[onUpdateNode.mock.calls.length - 1]
    expect(lastCall[0]).toBe('NODE_A')
  })

  it('calls onUpdateNode when description is changed', async () => {
    const user = userEvent.setup()
    const onUpdateNode = vi.fn()

    render(
      <RightInspector
        selectedNode={mockNode}
        selectedEdge={null}
        allNodeIds={['NODE_A']}
        onUpdateNode={onUpdateNode}
      />
    )

    const descInput = screen.getByDisplayValue('Test node')
    await user.clear(descInput)
    await user.type(descInput, 'New desc')

    expect(onUpdateNode).toHaveBeenCalledWith('NODE_A', expect.objectContaining({ description: expect.any(String) }))
  })

  it('calls onUpdateNode when cause is changed', async () => {
    const user = userEvent.setup()
    const onUpdateNode = vi.fn()

    render(
      <RightInspector
        selectedNode={mockNode}
        selectedEdge={null}
        allNodeIds={['NODE_A']}
        onUpdateNode={onUpdateNode}
      />
    )

    // Find the cause select (the one with COMPLAINT as a cause option, not the event filter checkbox)
    const causeSelect = screen.getAllByRole('combobox').find(s => s.value === 'COMPLAINT')
    await user.selectOptions(causeSelect, 'BOUNCE_HARD')
    expect(onUpdateNode).toHaveBeenCalledWith('NODE_A', { cause: 'BOUNCE_HARD' })
  })

  it('calls onUpdateNode when matchMode radio is clicked', async () => {
    const user = userEvent.setup()
    const onUpdateNode = vi.fn()

    render(
      <RightInspector
        selectedNode={mockNode}
        selectedEdge={null}
        allNodeIds={['NODE_A']}
        onUpdateNode={onUpdateNode}
      />
    )

    await user.click(screen.getByLabelText('scan'))
    expect(onUpdateNode).toHaveBeenCalledWith('NODE_A', { matchMode: 'scan' })
  })

  it('shows event filter checkboxes and toggles them', async () => {
    const user = userEvent.setup()
    const onUpdateNode = vi.fn()

    render(
      <RightInspector
        selectedNode={mockNode}
        selectedEdge={null}
        allNodeIds={['NODE_A']}
        onUpdateNode={onUpdateNode}
      />
    )

    // COMPLAINT and BOUNCE should be checked
    expect(screen.getByLabelText('COMPLAINT')).toBeChecked()
    expect(screen.getByLabelText('BOUNCE')).toBeChecked()
    expect(screen.getByLabelText('DELIVERED')).not.toBeChecked()

    await user.click(screen.getByLabelText('DELIVERED'))
    expect(onUpdateNode).toHaveBeenCalledWith('NODE_A', {
      eventFilter: ['COMPLAINT', 'BOUNCE', 'DELIVERED'],
    })
  })

  it('shows edge type with color styling for onMatch edges', () => {
    const matchEdge = { ...mockEdge, data: { edgeType: 'onMatch' } }
    render(
      <RightInspector
        selectedNode={null}
        selectedEdge={matchEdge}
        allNodeIds={[]}
        onUpdateNode={vi.fn()}
      />
    )

    const typeText = screen.getByText('onMatch')
    expect(typeText.className).toContain('text-green-600')
  })

  it('shows edge type with color styling for onNoMatch edges', () => {
    const noMatchEdge = { ...mockEdge, data: { edgeType: 'onNoMatch' } }
    render(
      <RightInspector
        selectedNode={null}
        selectedEdge={noMatchEdge}
        allNodeIds={[]}
        onUpdateNode={vi.fn()}
      />
    )

    const typeText = screen.getByText('onNoMatch')
    expect(typeText.className).toContain('text-orange-600')
  })

  it('calls onUpdateNode when next routing is changed', async () => {
    const user = userEvent.setup()
    const onUpdateNode = vi.fn()

    render(
      <RightInspector
        selectedNode={mockNode}
        selectedEdge={null}
        allNodeIds={['NODE_A', 'NODE_B']}
        onUpdateNode={onUpdateNode}
      />
    )

    // Find the "Next (no match fallback)" select
    const nextSelects = screen.getAllByDisplayValue('— terminal (stop) —')
    await user.selectOptions(nextSelects[0], 'NODE_B')
    expect(onUpdateNode).toHaveBeenCalledWith('NODE_A', { next: 'NODE_B' })
  })

  it('calls onUpdateNode when onMatch routing is changed', async () => {
    const user = userEvent.setup()
    const onUpdateNode = vi.fn()

    render(
      <RightInspector
        selectedNode={mockNode}
        selectedEdge={null}
        allNodeIds={['NODE_A', 'NODE_B']}
        onUpdateNode={onUpdateNode}
      />
    )

    const useNextSelects = screen.getAllByDisplayValue('— use next —')
    await user.selectOptions(useNextSelects[0], 'NODE_B')
    expect(onUpdateNode).toHaveBeenCalledWith('NODE_A', { onMatch: 'NODE_B' })
  })

  it('calls onUpdateNode when onNoMatch routing is changed', async () => {
    const user = userEvent.setup()
    const onUpdateNode = vi.fn()

    render(
      <RightInspector
        selectedNode={mockNode}
        selectedEdge={null}
        allNodeIds={['NODE_A', 'NODE_B']}
        onUpdateNode={onUpdateNode}
      />
    )

    const useNextSelects = screen.getAllByDisplayValue('— use next —')
    await user.selectOptions(useNextSelects[1], 'NODE_B')
    expect(onUpdateNode).toHaveBeenCalledWith('NODE_A', { onNoMatch: 'NODE_B' })
  })

  it('sets routing to null when cleared', async () => {
    const user = userEvent.setup()
    const onUpdateNode = vi.fn()

    const nodeWithRouting = {
      ...mockNode,
      data: { ...mockNode.data, next: 'NODE_B' },
    }

    render(
      <RightInspector
        selectedNode={nodeWithRouting}
        selectedEdge={null}
        allNodeIds={['NODE_A', 'NODE_B']}
        onUpdateNode={onUpdateNode}
      />
    )

    // Clear the next routing (select the empty option)
    const nextSelect = screen.getByDisplayValue('NODE_B')
    await user.selectOptions(nextSelect, '')
    expect(onUpdateNode).toHaveBeenCalledWith('NODE_A', { next: null })
  })

  it('renders conditions editor with existing conditions', () => {
    render(
      <RightInspector
        selectedNode={mockNode}
        selectedEdge={null}
        allNodeIds={['NODE_A']}
        onUpdateNode={vi.fn()}
      />
    )

    // The condition "type equals COMPLAINT" should be rendered
    expect(screen.getByText('Conditions (AND)')).toBeInTheDocument()
  })

  it('excludes selected node from routing dropdowns', () => {
    render(
      <RightInspector
        selectedNode={mockNode}
        selectedEdge={null}
        allNodeIds={['NODE_A', 'NODE_B', 'NODE_C']}
        onUpdateNode={vi.fn()}
      />
    )

    // The "Next" dropdown should not include NODE_A itself
    const nextSelect = screen.getAllByDisplayValue('— terminal (stop) —')[0]
    const options = Array.from(nextSelect.querySelectorAll('option'))
    const optionValues = options.map(o => o.value)
    expect(optionValues).not.toContain('NODE_A')
    expect(optionValues).toContain('NODE_B')
    expect(optionValues).toContain('NODE_C')
  })
})
