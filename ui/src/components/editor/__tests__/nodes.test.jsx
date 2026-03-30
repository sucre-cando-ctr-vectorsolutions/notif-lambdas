import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ReactFlowProvider } from '@xyflow/react'
import DecisionNode from '../nodes/DecisionNode'
import BranchNode from '../nodes/BranchNode'
import ContributingNode from '../nodes/ContributingNode'

// React Flow nodes require the provider for Handle components
function renderWithProvider(Component, props) {
  return render(
    <ReactFlowProvider>
      <Component {...props} />
    </ReactFlowProvider>
  )
}

describe('DecisionNode', () => {
  const baseData = {
    id: 'COMPLAINT_CHECK',
    description: 'Check for complaints',
    cause: 'COMPLAINT',
    matchMode: 'any',
    eventFilter: ['COMPLAINT', 'BOUNCE'],
    isEntry: false,
  }

  it('renders node ID', () => {
    renderWithProvider(DecisionNode, { data: baseData, selected: false })
    expect(screen.getByText('COMPLAINT_CHECK')).toBeInTheDocument()
  })

  it('renders description', () => {
    renderWithProvider(DecisionNode, { data: baseData, selected: false })
    expect(screen.getByText('Check for complaints')).toBeInTheDocument()
  })

  it('renders cause badge', () => {
    renderWithProvider(DecisionNode, { data: baseData, selected: false })
    expect(screen.getByText('COMPLAINT')).toBeInTheDocument()
  })

  it('renders match mode badge', () => {
    renderWithProvider(DecisionNode, { data: baseData, selected: false })
    expect(screen.getByText('any')).toBeInTheDocument()
  })

  it('renders event filter', () => {
    renderWithProvider(DecisionNode, { data: baseData, selected: false })
    expect(screen.getByText('filter: COMPLAINT, BOUNCE')).toBeInTheDocument()
  })

  it('shows ENTRY badge when isEntry is true', () => {
    renderWithProvider(DecisionNode, { data: { ...baseData, isEntry: true }, selected: false })
    expect(screen.getByText('ENTRY')).toBeInTheDocument()
  })

  it('does not show ENTRY badge when isEntry is false', () => {
    renderWithProvider(DecisionNode, { data: baseData, selected: false })
    expect(screen.queryByText('ENTRY')).not.toBeInTheDocument()
  })

  it('applies selected border style', () => {
    const { container } = renderWithProvider(DecisionNode, { data: baseData, selected: true })
    const node = container.firstChild
    expect(node.className).toContain('border-blue-500')
  })

  it('applies green ring when isEntry', () => {
    const { container } = renderWithProvider(DecisionNode, { data: { ...baseData, isEntry: true }, selected: false })
    const node = container.firstChild
    expect(node.className).toContain('ring-green-400')
  })

  it('hides description when empty', () => {
    renderWithProvider(DecisionNode, { data: { ...baseData, description: '' }, selected: false })
    expect(screen.queryByText('Check for complaints')).not.toBeInTheDocument()
  })

  it('hides cause badge when empty', () => {
    const { container } = renderWithProvider(DecisionNode, { data: { ...baseData, cause: '' }, selected: false })
    expect(screen.queryByText('COMPLAINT')).not.toBeInTheDocument()
  })

  it('hides event filter when empty', () => {
    renderWithProvider(DecisionNode, { data: { ...baseData, eventFilter: [] }, selected: false })
    expect(screen.queryByText(/filter:/)).not.toBeInTheDocument()
  })
})

describe('BranchNode', () => {
  const baseData = {
    id: 'BRANCH_CHECK',
    description: 'Branch decision',
    cause: 'BOUNCE_HARD',
    matchMode: 'latest',
    eventFilter: [],
    isEntry: false,
    onMatch: 'TARGET_A',
    onNoMatch: 'TARGET_B',
    next: null,
  }

  it('renders node ID', () => {
    renderWithProvider(BranchNode, { data: baseData, selected: false })
    expect(screen.getByText('BRANCH_CHECK')).toBeInTheDocument()
  })

  it('renders BRANCH badge', () => {
    renderWithProvider(BranchNode, { data: baseData, selected: false })
    expect(screen.getByText('BRANCH')).toBeInTheDocument()
  })

  it('renders cause badge', () => {
    renderWithProvider(BranchNode, { data: baseData, selected: false })
    expect(screen.getByText('BOUNCE_HARD')).toBeInTheDocument()
  })

  it('renders routing hints', () => {
    renderWithProvider(BranchNode, { data: baseData, selected: false })
    expect(screen.getByText(/TARGET_A/)).toBeInTheDocument()
    expect(screen.getByText(/TARGET_B/)).toBeInTheDocument()
  })

  it('shows dash when routing targets are missing', () => {
    renderWithProvider(BranchNode, { data: { ...baseData, onMatch: null, onNoMatch: null }, selected: false })
    const dashes = screen.getAllByText(/—/)
    expect(dashes.length).toBeGreaterThanOrEqual(1)
  })

  it('applies purple selected border', () => {
    const { container } = renderWithProvider(BranchNode, { data: baseData, selected: true })
    expect(container.firstChild.className).toContain('border-purple-500')
  })

  it('shows ENTRY badge when isEntry', () => {
    renderWithProvider(BranchNode, { data: { ...baseData, isEntry: true }, selected: false })
    expect(screen.getByText('ENTRY')).toBeInTheDocument()
  })
})

describe('ContributingNode', () => {
  const baseData = {
    id: 'THROTTLE_SIGNAL',
    description: 'Detect throttling',
    cause: 'THROTTLED',
    matchMode: 'scan',
    eventFilter: ['DELAY'],
    isEntry: false,
  }

  it('renders node ID', () => {
    renderWithProvider(ContributingNode, { data: baseData, selected: false })
    expect(screen.getByText('THROTTLE_SIGNAL')).toBeInTheDocument()
  })

  it('renders CONTRIB badge', () => {
    renderWithProvider(ContributingNode, { data: baseData, selected: false })
    expect(screen.getByText('CONTRIB')).toBeInTheDocument()
  })

  it('renders description', () => {
    renderWithProvider(ContributingNode, { data: baseData, selected: false })
    expect(screen.getByText('Detect throttling')).toBeInTheDocument()
  })

  it('renders cause badge', () => {
    renderWithProvider(ContributingNode, { data: baseData, selected: false })
    expect(screen.getByText('THROTTLED')).toBeInTheDocument()
  })

  it('renders match mode', () => {
    renderWithProvider(ContributingNode, { data: baseData, selected: false })
    expect(screen.getByText('scan')).toBeInTheDocument()
  })

  it('renders event filter', () => {
    renderWithProvider(ContributingNode, { data: baseData, selected: false })
    expect(screen.getByText('filter: DELAY')).toBeInTheDocument()
  })

  it('applies teal selected border', () => {
    const { container } = renderWithProvider(ContributingNode, { data: baseData, selected: true })
    expect(container.firstChild.className).toContain('border-teal-500')
  })

  it('uses dashed border style', () => {
    const { container } = renderWithProvider(ContributingNode, { data: baseData, selected: false })
    expect(container.firstChild.className).toContain('border-dashed')
  })
})
