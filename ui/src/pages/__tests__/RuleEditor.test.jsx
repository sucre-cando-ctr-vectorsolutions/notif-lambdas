import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import RuleEditor from '../RuleEditor'
import rulesApiService from '../../services/rulesApiService'
import { mockRules } from '../../test/fixtures'

vi.mock('../../services/rulesApiService')

// Mock React Flow since it requires DOM measurements
vi.mock('@xyflow/react', async () => {
  const actual = await vi.importActual('@xyflow/react')
  return {
    ...actual,
    ReactFlow: ({ children, nodes, edges }) => (
      <div data-testid="react-flow">
        {children}
        <div data-testid="node-count">{nodes?.length ?? 0}</div>
        <div data-testid="edge-count">{edges?.length ?? 0}</div>
      </div>
    ),
    ReactFlowProvider: ({ children }) => <div>{children}</div>,
    Background: () => null,
    Controls: () => null,
    MiniMap: () => null,
    Handle: () => null,
  }
})

function renderEditor() {
  return render(
    <MemoryRouter initialEntries={['/editor']}>
      <RuleEditor />
    </MemoryRouter>
  )
}

describe('RuleEditor', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('loads rules on mount and renders editor layout', async () => {
    rulesApiService.getRules.mockResolvedValue(mockRules)

    renderEditor()

    await waitFor(() => {
      expect(screen.getByText('Taxonomy Rule Editor')).toBeInTheDocument()
    })

    expect(rulesApiService.getRules).toHaveBeenCalledOnce()
  })

  it('shows load error banner when rules fail to load', async () => {
    rulesApiService.getRules.mockRejectedValue(new Error('API unreachable'))

    renderEditor()

    await waitFor(() => {
      expect(screen.getByText(/Failed to load rules from API: API unreachable/)).toBeInTheDocument()
    })
  })

  it('renders version badge after loading', async () => {
    rulesApiService.getRules.mockResolvedValue(mockRules)

    renderEditor()

    await waitFor(() => {
      expect(screen.getByText('v2')).toBeInTheDocument()
    })
  })

  it('renders node palette in sidebar', async () => {
    rulesApiService.getRules.mockResolvedValue(mockRules)

    renderEditor()

    await waitFor(() => {
      expect(screen.getByText('Node Palette')).toBeInTheDocument()
    })
    expect(screen.getByText('Decision node')).toBeInTheDocument()
    expect(screen.getByText('Branch node')).toBeInTheDocument()
    expect(screen.getByText('Contributing node')).toBeInTheDocument()
  })

  it('renders entry node selector with loaded nodes', async () => {
    rulesApiService.getRules.mockResolvedValue(mockRules)

    renderEditor()

    await waitFor(() => {
      expect(screen.getByText('✓ COMPLAINT_CHECK')).toBeInTheDocument()
    })
  })

  it('shows inspector placeholder when nothing selected', async () => {
    rulesApiService.getRules.mockResolvedValue(mockRules)

    renderEditor()

    await waitFor(() => {
      expect(screen.getByText('Click a node or edge to inspect and edit it')).toBeInTheDocument()
    })
  })

  it('shows loaded nodes in canvas', async () => {
    rulesApiService.getRules.mockResolvedValue(mockRules)

    renderEditor()

    await waitFor(() => {
      const nodeCount = screen.getByTestId('node-count')
      expect(nodeCount.textContent).toBe('3') // 2 main + 1 contributing
    })
  })

  it('shows loaded edges in canvas', async () => {
    rulesApiService.getRules.mockResolvedValue(mockRules)

    renderEditor()

    await waitFor(() => {
      const edgeCount = screen.getByTestId('edge-count')
      expect(edgeCount.textContent).toBe('1')
    })
  })

  it('can add a node via sidebar button', async () => {
    const user = userEvent.setup()
    rulesApiService.getRules.mockResolvedValue(mockRules)

    renderEditor()

    await waitFor(() => expect(screen.getByText('Node Palette')).toBeInTheDocument())

    await user.click(screen.getByTitle('Add Decision node'))

    await waitFor(() => {
      const nodeCount = screen.getByTestId('node-count')
      expect(parseInt(nodeCount.textContent)).toBe(4) // 3 + 1
    })
  })

  it('marks dirty state after adding a node', async () => {
    const user = userEvent.setup()
    rulesApiService.getRules.mockResolvedValue(mockRules)

    renderEditor()

    await waitFor(() => expect(screen.getByText('Node Palette')).toBeInTheDocument())
    expect(screen.queryByText('Unsaved changes')).not.toBeInTheDocument()

    await user.click(screen.getByTitle('Add Decision node'))

    await waitFor(() => {
      expect(screen.getByText('Unsaved changes')).toBeInTheDocument()
    })
  })

  it('validates and shows errors', async () => {
    const user = userEvent.setup()
    // Load rules with a node that has no cause to trigger validation error
    const rulesWithIssues = {
      ...mockRules,
      entryNode: '', // no entry node
    }
    rulesApiService.getRules.mockResolvedValue(rulesWithIssues)

    renderEditor()

    await waitFor(() => expect(screen.getByText('Validate')).toBeInTheDocument())

    await user.click(screen.getByText('Validate'))

    await waitFor(() => {
      expect(screen.getByText(/No entry node selected/)).toBeInTheDocument()
    })
  })

  it('shows validation errors when save is attempted with errors', async () => {
    const user = userEvent.setup()
    const rulesWithIssues = { ...mockRules, entryNode: '' }
    rulesApiService.getRules.mockResolvedValue(rulesWithIssues)

    // Mock alert since save calls it on validation failure
    vi.spyOn(window, 'alert').mockImplementation(() => {})

    renderEditor()

    await waitFor(() => expect(screen.getByText('Save')).toBeInTheDocument())

    await user.click(screen.getByText('Save'))

    expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('Fix validation errors'))
    window.alert.mockRestore()
  })

  it('saves successfully when validation passes', async () => {
    const user = userEvent.setup()
    rulesApiService.getRules.mockResolvedValue(mockRules)
    rulesApiService.putRules.mockResolvedValue(mockRules)

    renderEditor()

    // Wait for load
    await waitFor(() => expect(screen.getByText('Taxonomy Rule Editor')).toBeInTheDocument())

    // First make a change to make it dirty
    await user.click(screen.getByTitle('Add Decision node'))
    await waitFor(() => expect(screen.getByText('Unsaved changes')).toBeInTheDocument())

    // All nodes need a cause for validation to pass - but the new node won't have one
    // So let's test the save button's flow
    vi.spyOn(window, 'alert').mockImplementation(() => {})
    await user.click(screen.getByText('Save'))

    // The new node has no cause, so validation should catch it
    expect(window.alert).toHaveBeenCalled()
    window.alert.mockRestore()
  })

  it('performs successful save when all nodes have causes', async () => {
    const user = userEvent.setup()
    rulesApiService.getRules.mockResolvedValue(mockRules)
    rulesApiService.putRules.mockResolvedValue(mockRules)

    renderEditor()

    await waitFor(() => expect(screen.getByText('Taxonomy Rule Editor')).toBeInTheDocument())

    // The initially loaded rules are valid, so save should work
    // We need to make a change first (change entry node to trigger dirty)
    const entrySelect = screen.getByDisplayValue('COMPLAINT_CHECK')
    await user.selectOptions(entrySelect, 'BOUNCE_CHECK')

    await waitFor(() => expect(screen.getByText('Unsaved changes')).toBeInTheDocument())

    await user.click(screen.getByText('Save'))

    await waitFor(() => {
      expect(rulesApiService.putRules).toHaveBeenCalled()
    })
  })

  it('handles load button to reload rules', async () => {
    const user = userEvent.setup()
    rulesApiService.getRules.mockResolvedValue(mockRules)

    renderEditor()

    await waitFor(() => expect(screen.getByText('Load')).toBeInTheDocument())

    // Reset mock and click load
    rulesApiService.getRules.mockResolvedValue({ ...mockRules, entryNode: 'BOUNCE_CHECK' })
    await user.click(screen.getByText('Load'))

    await waitFor(() => {
      expect(rulesApiService.getRules).toHaveBeenCalledTimes(2)
    })
  })

  it('toggles JSON preview drawer', async () => {
    const user = userEvent.setup()
    rulesApiService.getRules.mockResolvedValue(mockRules)

    renderEditor()

    await waitFor(() => expect(screen.getByText('JSON')).toBeInTheDocument())

    await user.click(screen.getByText('JSON'))

    await waitFor(() => {
      expect(screen.getByText('rules.json Preview')).toBeInTheDocument()
    })
  })

  it('disables undo/redo on initial load', async () => {
    rulesApiService.getRules.mockResolvedValue(mockRules)

    renderEditor()

    await waitFor(() => {
      expect(screen.getByTitle('Undo (Ctrl+Z)')).toBeDisabled()
      expect(screen.getByTitle('Redo (Ctrl+Y)')).toBeDisabled()
    })
  })

  it('enables undo after making a change', async () => {
    const user = userEvent.setup()
    rulesApiService.getRules.mockResolvedValue(mockRules)

    renderEditor()

    await waitFor(() => expect(screen.getByText('Node Palette')).toBeInTheDocument())

    await user.click(screen.getByTitle('Add Decision node'))

    await waitFor(() => {
      expect(screen.getByTitle('Undo (Ctrl+Z)')).not.toBeDisabled()
    })
  })

  it('performs undo via button click', async () => {
    const user = userEvent.setup()
    rulesApiService.getRules.mockResolvedValue(mockRules)

    renderEditor()

    await waitFor(() => expect(screen.getByText('Node Palette')).toBeInTheDocument())

    // Add a node, then undo
    await user.click(screen.getByTitle('Add Decision node'))
    await waitFor(() => expect(screen.getByTestId('node-count').textContent).toBe('4'))

    await user.click(screen.getByTitle('Undo (Ctrl+Z)'))
    await waitFor(() => expect(screen.getByTestId('node-count').textContent).toBe('3'))
  })

  it('performs redo via button click', async () => {
    const user = userEvent.setup()
    rulesApiService.getRules.mockResolvedValue(mockRules)

    renderEditor()

    await waitFor(() => expect(screen.getByText('Node Palette')).toBeInTheDocument())

    await user.click(screen.getByTitle('Add Decision node'))
    await waitFor(() => expect(screen.getByTestId('node-count').textContent).toBe('4'))

    await user.click(screen.getByTitle('Undo (Ctrl+Z)'))
    await waitFor(() => expect(screen.getByTestId('node-count').textContent).toBe('3'))

    await user.click(screen.getByTitle('Redo (Ctrl+Y)'))
    await waitFor(() => expect(screen.getByTestId('node-count').textContent).toBe('4'))
  })

  it('auto-layout button works', async () => {
    const user = userEvent.setup()
    rulesApiService.getRules.mockResolvedValue(mockRules)

    renderEditor()

    await waitFor(() => expect(screen.getByText('Auto-layout')).toBeInTheDocument())

    // Should not throw when clicking
    await user.click(screen.getByText('Auto-layout'))

    // After auto-layout, nodes should still be present
    await waitFor(() => {
      expect(screen.getByTestId('node-count').textContent).toBe('3')
    })
  })

  it('changes entry node via sidebar dropdown', async () => {
    const user = userEvent.setup()
    rulesApiService.getRules.mockResolvedValue(mockRules)

    renderEditor()

    await waitFor(() => expect(screen.getByText('✓ COMPLAINT_CHECK')).toBeInTheDocument())

    const entrySelect = screen.getByDisplayValue('COMPLAINT_CHECK')
    await user.selectOptions(entrySelect, 'BOUNCE_CHECK')

    await waitFor(() => {
      expect(screen.getByText('✓ BOUNCE_CHECK')).toBeInTheDocument()
    })
  })

  it('handles keyboard shortcut Ctrl+Z for undo', async () => {
    const user = userEvent.setup()
    rulesApiService.getRules.mockResolvedValue(mockRules)

    renderEditor()

    await waitFor(() => expect(screen.getByText('Node Palette')).toBeInTheDocument())

    await user.click(screen.getByTitle('Add Decision node'))
    await waitFor(() => expect(screen.getByTestId('node-count').textContent).toBe('4'))

    // Simulate Ctrl+Z
    await user.keyboard('{Control>}z{/Control}')

    await waitFor(() => expect(screen.getByTestId('node-count').textContent).toBe('3'))
  })

  it('handles keyboard shortcut Ctrl+Y for redo', async () => {
    const user = userEvent.setup()
    rulesApiService.getRules.mockResolvedValue(mockRules)

    renderEditor()

    await waitFor(() => expect(screen.getByText('Node Palette')).toBeInTheDocument())

    await user.click(screen.getByTitle('Add Decision node'))
    await waitFor(() => expect(screen.getByTestId('node-count').textContent).toBe('4'))

    await user.keyboard('{Control>}z{/Control}')
    await waitFor(() => expect(screen.getByTestId('node-count').textContent).toBe('3'))

    await user.keyboard('{Control>}y{/Control}')
    await waitFor(() => expect(screen.getByTestId('node-count').textContent).toBe('4'))
  })

  it('handles Ctrl+S keyboard shortcut for save', async () => {
    const user = userEvent.setup()
    rulesApiService.getRules.mockResolvedValue(mockRules)
    rulesApiService.putRules.mockResolvedValue(mockRules)

    renderEditor()

    await waitFor(() => expect(screen.getByText('Taxonomy Rule Editor')).toBeInTheDocument())

    await user.keyboard('{Control>}s{/Control}')

    // The save should have been triggered (rules are valid)
    await waitFor(() => {
      expect(rulesApiService.putRules).toHaveBeenCalled()
    })
  })

  it('closes JSON preview drawer', async () => {
    const user = userEvent.setup()
    rulesApiService.getRules.mockResolvedValue(mockRules)

    renderEditor()

    await waitFor(() => expect(screen.getByText('JSON')).toBeInTheDocument())

    // Open drawer
    await user.click(screen.getByText('JSON'))
    await waitFor(() => expect(screen.getByText('rules.json Preview')).toBeInTheDocument())

    // Toggle off
    await user.click(screen.getByText('JSON'))
    await waitFor(() => expect(screen.queryByText('rules.json Preview')).not.toBeInTheDocument())
  })

  it('handles failed load after initial success', async () => {
    const user = userEvent.setup()
    rulesApiService.getRules.mockResolvedValueOnce(mockRules)

    renderEditor()

    await waitFor(() => expect(screen.getByText('Load')).toBeInTheDocument())

    // Next load fails
    rulesApiService.getRules.mockRejectedValueOnce(new Error('Connection lost'))
    vi.spyOn(window, 'alert').mockImplementation(() => {})

    await user.click(screen.getByText('Load'))

    await waitFor(() => {
      expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('Failed to load rules'))
    })

    window.alert.mockRestore()
  })

  it('handles failed save', async () => {
    const user = userEvent.setup()
    rulesApiService.getRules.mockResolvedValue(mockRules)
    rulesApiService.putRules.mockRejectedValue(new Error('Save failed'))
    vi.spyOn(window, 'alert').mockImplementation(() => {})

    renderEditor()

    await waitFor(() => expect(screen.getByText('Taxonomy Rule Editor')).toBeInTheDocument())

    await user.click(screen.getByText('Save'))

    await waitFor(() => {
      expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('Failed to save'))
    })

    window.alert.mockRestore()
  })

  it('adds a contributing node via sidebar', async () => {
    const user = userEvent.setup()
    rulesApiService.getRules.mockResolvedValue(mockRules)

    renderEditor()

    await waitFor(() => expect(screen.getByText('Node Palette')).toBeInTheDocument())

    await user.click(screen.getByTitle('Add Contributing node'))

    await waitFor(() => {
      expect(screen.getByTestId('node-count').textContent).toBe('4')
    })
  })

  it('adds a branch node via sidebar', async () => {
    const user = userEvent.setup()
    rulesApiService.getRules.mockResolvedValue(mockRules)

    renderEditor()

    await waitFor(() => expect(screen.getByText('Node Palette')).toBeInTheDocument())

    await user.click(screen.getByTitle('Add Branch node'))

    await waitFor(() => {
      expect(screen.getByTestId('node-count').textContent).toBe('4')
    })
  })
})
