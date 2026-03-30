import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ConditionsEditor from '../ConditionsEditor'

describe('ConditionsEditor', () => {
  it('shows empty message when no conditions', () => {
    render(<ConditionsEditor conditions={[]} onChange={vi.fn()} />)
    expect(screen.getByText('No conditions — node always matches')).toBeInTheDocument()
  })

  it('renders existing conditions', () => {
    const conditions = [
      { field: 'type', op: 'equals', value: 'BOUNCE' },
      { field: 'bounceType', op: 'in', value: ['Permanent', 'Transient'] },
    ]

    render(<ConditionsEditor conditions={conditions} onChange={vi.fn()} />)

    expect(screen.getByDisplayValue('BOUNCE')).toBeInTheDocument()
    expect(screen.getByDisplayValue('Permanent, Transient')).toBeInTheDocument()
  })

  it('adds a new condition when "Add condition" is clicked', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()

    render(<ConditionsEditor conditions={[]} onChange={onChange} />)

    await user.click(screen.getByText('Add condition'))

    expect(onChange).toHaveBeenCalledWith([
      { field: 'type', op: 'equals', value: '' },
    ])
  })

  it('removes a condition when trash button is clicked', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const conditions = [
      { field: 'type', op: 'equals', value: 'BOUNCE' },
      { field: 'smtpStatus', op: 'regex', value: '5\\d\\d' },
    ]

    render(<ConditionsEditor conditions={conditions} onChange={onChange} />)

    // Click the first trash button
    const trashButtons = screen.getAllByRole('button').filter(b =>
      b.querySelector('svg') && !b.textContent.includes('Add')
    )
    await user.click(trashButtons[0])

    expect(onChange).toHaveBeenCalledWith([
      { field: 'smtpStatus', op: 'regex', value: '5\\d\\d' },
    ])
  })

  it('updates field when changed', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const conditions = [{ field: 'type', op: 'equals', value: 'BOUNCE' }]

    render(<ConditionsEditor conditions={conditions} onChange={onChange} />)

    const fieldSelect = screen.getAllByRole('combobox')[0]
    await user.selectOptions(fieldSelect, 'smtpStatus')

    expect(onChange).toHaveBeenCalledWith([
      { field: 'smtpStatus', op: 'equals', value: 'BOUNCE' },
    ])
  })

  it('updates op and normalizes value when switching to array op', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const conditions = [{ field: 'type', op: 'equals', value: 'BOUNCE' }]

    render(<ConditionsEditor conditions={conditions} onChange={onChange} />)

    const opSelect = screen.getAllByRole('combobox')[1]
    await user.selectOptions(opSelect, 'in')

    expect(onChange).toHaveBeenCalledWith([
      { field: 'type', op: 'in', value: ['BOUNCE'] },
    ])
  })

  it('normalizes value to string when switching from array to scalar op', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const conditions = [{ field: 'type', op: 'in', value: ['BOUNCE', 'COMPLAINT'] }]

    render(<ConditionsEditor conditions={conditions} onChange={onChange} />)

    const opSelect = screen.getAllByRole('combobox')[1]
    await user.selectOptions(opSelect, 'equals')

    expect(onChange).toHaveBeenCalledWith([
      { field: 'type', op: 'equals', value: 'BOUNCE, COMPLAINT' },
    ])
  })

  it('hides value input for exists/notExists ops', () => {
    const conditions = [{ field: 'type', op: 'exists', value: '' }]
    render(<ConditionsEditor conditions={conditions} onChange={vi.fn()} />)

    expect(screen.queryByPlaceholderText('value')).not.toBeInTheDocument()
  })

  it('shows value input for scalar ops', () => {
    const conditions = [{ field: 'type', op: 'equals', value: 'BOUNCE' }]
    render(<ConditionsEditor conditions={conditions} onChange={vi.fn()} />)

    expect(screen.getByDisplayValue('BOUNCE')).toBeInTheDocument()
  })

  it('shows comma-separated hint for array ops', () => {
    const conditions = [{ field: 'type', op: 'in', value: [] }]
    render(<ConditionsEditor conditions={conditions} onChange={vi.fn()} />)

    expect(screen.getByText('(comma-separated)')).toBeInTheDocument()
  })

  it('updates value for scalar ops', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const conditions = [{ field: 'type', op: 'equals', value: '' }]

    // Re-render with updated conditions as onChange is called
    const { rerender } = render(<ConditionsEditor conditions={conditions} onChange={onChange} />)

    const valueInput = screen.getByPlaceholderText('value')
    // Type just one character since the component is controlled and won't update without rerender
    await user.type(valueInput, 'B')

    expect(onChange).toHaveBeenCalled()
    const firstCall = onChange.mock.calls[0]
    expect(firstCall[0][0].value).toBe('B')
  })

  it('converts comma-separated input to array for in op', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const conditions = [{ field: 'type', op: 'in', value: [] }]

    render(<ConditionsEditor conditions={conditions} onChange={onChange} />)

    const valueInput = screen.getByPlaceholderText('VAL1, VAL2, ...')
    await user.type(valueInput, 'A, B')

    // Last call should have array value
    const lastCall = onChange.mock.calls[onChange.mock.calls.length - 1]
    expect(Array.isArray(lastCall[0][0].value)).toBe(true)
  })

  it('renders multiple conditions', () => {
    const conditions = [
      { field: 'type', op: 'equals', value: 'BOUNCE' },
      { field: 'bounceType', op: 'equals', value: 'Permanent' },
      { field: 'smtpStatus', op: 'regex', value: '5\\d\\d' },
    ]

    render(<ConditionsEditor conditions={conditions} onChange={vi.fn()} />)

    expect(screen.getByDisplayValue('BOUNCE')).toBeInTheDocument()
    expect(screen.getByDisplayValue('Permanent')).toBeInTheDocument()
    expect(screen.getByDisplayValue('5\\d\\d')).toBeInTheDocument()
  })

  it('handles empty array op with empty value', () => {
    const onChange = vi.fn()
    const conditions = [{ field: 'type', op: 'in', value: '' }]

    render(<ConditionsEditor conditions={conditions} onChange={onChange} />)

    // Should render without error; value input should be empty
    const input = screen.getByPlaceholderText('VAL1, VAL2, ...')
    expect(input.value).toBe('')
  })
})
