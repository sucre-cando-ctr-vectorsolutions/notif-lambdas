import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import TopBar from '../TopBar'

function renderTopBar(props = {}) {
  const defaults = {
    rulesVersion: 'v2',
    isDirty: false,
    validationErrors: [],
    canUndo: false,
    canRedo: false,
    saving: false,
    showJsonPreview: false,
    onLoad: vi.fn(),
    onSave: vi.fn(),
    onAutoLayout: vi.fn(),
    onValidate: vi.fn(),
    onUndo: vi.fn(),
    onRedo: vi.fn(),
    onToggleJsonPreview: vi.fn(),
  }

  return render(
    <MemoryRouter>
      <TopBar {...defaults} {...props} />
    </MemoryRouter>
  )
}

describe('TopBar', () => {
  it('renders the title and version badge', () => {
    renderTopBar()
    expect(screen.getByText('Taxonomy Rule Editor')).toBeInTheDocument()
    expect(screen.getByText('v2')).toBeInTheDocument()
  })

  it('shows "Unsaved changes" when isDirty', () => {
    renderTopBar({ isDirty: true })
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument()
  })

  it('hides "Unsaved changes" when not dirty', () => {
    renderTopBar({ isDirty: false })
    expect(screen.queryByText('Unsaved changes')).not.toBeInTheDocument()
  })

  it('shows validation error badge with count', () => {
    renderTopBar({ validationErrors: ['Error 1', 'Error 2'] })
    expect(screen.getByText('2 errors')).toBeInTheDocument()
  })

  it('shows singular "error" when count is 1', () => {
    renderTopBar({ validationErrors: ['Error 1'] })
    expect(screen.getByText('1 error')).toBeInTheDocument()
  })

  it('calls onLoad when Load button is clicked', async () => {
    const user = userEvent.setup()
    const onLoad = vi.fn()
    renderTopBar({ onLoad })

    await user.click(screen.getByText('Load'))
    expect(onLoad).toHaveBeenCalled()
  })

  it('calls onAutoLayout when Auto-layout button is clicked', async () => {
    const user = userEvent.setup()
    const onAutoLayout = vi.fn()
    renderTopBar({ onAutoLayout })

    await user.click(screen.getByText('Auto-layout'))
    expect(onAutoLayout).toHaveBeenCalled()
  })

  it('calls onToggleJsonPreview when JSON button is clicked', async () => {
    const user = userEvent.setup()
    const onToggleJsonPreview = vi.fn()
    renderTopBar({ onToggleJsonPreview })

    await user.click(screen.getByText('JSON'))
    expect(onToggleJsonPreview).toHaveBeenCalled()
  })

  it('calls onValidate when Validate button is clicked', async () => {
    const user = userEvent.setup()
    const onValidate = vi.fn()
    renderTopBar({ onValidate })

    await user.click(screen.getByText('Validate'))
    expect(onValidate).toHaveBeenCalled()
  })

  it('calls onSave when Save button is clicked', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    renderTopBar({ onSave })

    await user.click(screen.getByText('Save'))
    expect(onSave).toHaveBeenCalled()
  })

  it('shows "Saving…" when saving is true', () => {
    renderTopBar({ saving: true })
    expect(screen.getByText('Saving…')).toBeInTheDocument()
  })

  it('disables Save button while saving', () => {
    renderTopBar({ saving: true })
    const saveBtn = screen.getByText('Saving…').closest('button')
    expect(saveBtn).toBeDisabled()
  })

  it('disables Undo when canUndo is false', () => {
    renderTopBar({ canUndo: false })
    const undoBtn = screen.getByTitle('Undo (Ctrl+Z)')
    expect(undoBtn).toBeDisabled()
  })

  it('enables Undo when canUndo is true', () => {
    renderTopBar({ canUndo: true })
    const undoBtn = screen.getByTitle('Undo (Ctrl+Z)')
    expect(undoBtn).not.toBeDisabled()
  })

  it('calls onUndo and onRedo', async () => {
    const user = userEvent.setup()
    const onUndo = vi.fn()
    const onRedo = vi.fn()
    renderTopBar({ canUndo: true, canRedo: true, onUndo, onRedo })

    await user.click(screen.getByTitle('Undo (Ctrl+Z)'))
    expect(onUndo).toHaveBeenCalled()

    await user.click(screen.getByTitle('Redo (Ctrl+Y)'))
    expect(onRedo).toHaveBeenCalled()
  })

  it('has a link back to Lookup', () => {
    renderTopBar()
    const link = screen.getByText('← Lookup')
    expect(link.closest('a')).toHaveAttribute('href', '/')
  })
})
