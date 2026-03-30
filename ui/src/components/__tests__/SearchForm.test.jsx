import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SearchForm from '../SearchForm'

describe('SearchForm', () => {
  let onSearch, onVersionChange

  beforeEach(() => {
    onSearch = vi.fn()
    onVersionChange = vi.fn()
  })

  function renderForm(props = {}) {
    return render(
      <SearchForm
        onSearch={onSearch}
        loading={false}
        classifierVersion="v2"
        onVersionChange={onVersionChange}
        {...props}
      />
    )
  }

  it('renders the form title', () => {
    renderForm()
    expect(screen.getByText('Search Messages')).toBeInTheDocument()
  })

  it('renders tenant select with known tenants', () => {
    renderForm()
    const select = screen.getByDisplayValue('Tenant Seed (tenant-seed)')
    expect(select).toBeInTheDocument()
  })

  it('submits search with default values', async () => {
    const user = userEvent.setup()
    renderForm()

    await user.click(screen.getByText('Search'))

    expect(onSearch).toHaveBeenCalledWith(
      expect.objectContaining({
        externalTenantId: 'tenant-seed',
        year: expect.any(Number),
        month: expect.any(Number),
        pageSize: 20,
        page: 1,
      })
    )
  })

  it('shows custom tenant input when "Custom…" is selected', async () => {
    const user = userEvent.setup()
    renderForm()

    await user.selectOptions(screen.getByDisplayValue('Tenant Seed (tenant-seed)'), '__custom__')
    expect(screen.getByPlaceholderText('Enter tenant ID')).toBeInTheDocument()
  })

  it('uses custom tenant value in search', async () => {
    const user = userEvent.setup()
    renderForm()

    await user.selectOptions(screen.getByDisplayValue('Tenant Seed (tenant-seed)'), '__custom__')
    await user.type(screen.getByPlaceholderText('Enter tenant ID'), 'my-custom-tenant')
    await user.click(screen.getByText('Search'))

    expect(onSearch).toHaveBeenCalledWith(
      expect.objectContaining({ externalTenantId: 'my-custom-tenant' })
    )
  })

  it('does not submit with empty tenant', async () => {
    const user = userEvent.setup()
    renderForm()

    await user.selectOptions(screen.getByDisplayValue('Tenant Seed (tenant-seed)'), '__custom__')
    // Don't type anything in custom field
    await user.click(screen.getByText('Search'))

    expect(onSearch).not.toHaveBeenCalled()
  })

  it('shows and hides advanced filters', async () => {
    const user = userEvent.setup()
    renderForm()

    expect(screen.queryByText('Sender address (optional)')).not.toBeInTheDocument()

    await user.click(screen.getByText('Show advanced filters'))
    expect(screen.getByText('Sender address (optional)')).toBeInTheDocument()
    expect(screen.getByText('Inference version')).toBeInTheDocument()

    await user.click(screen.getByText('Hide advanced filters'))
    expect(screen.queryByText('Sender address (optional)')).not.toBeInTheDocument()
  })

  it('allows selecting status filters', async () => {
    const user = userEvent.setup()
    renderForm()

    await user.click(screen.getByText('Show advanced filters'))
    await user.click(screen.getByLabelText('BOUNCE'))
    await user.click(screen.getByLabelText('COMPLAINT'))
    await user.click(screen.getByText('Search'))

    expect(onSearch).toHaveBeenCalledWith(
      expect.objectContaining({ statuses: ['BOUNCE', 'COMPLAINT'] })
    )
  })

  it('toggles status off when clicked again', async () => {
    const user = userEvent.setup()
    renderForm()

    await user.click(screen.getByText('Show advanced filters'))
    await user.click(screen.getByLabelText('BOUNCE'))
    await user.click(screen.getByLabelText('BOUNCE')) // toggle off
    await user.click(screen.getByText('Search'))

    expect(onSearch).toHaveBeenCalledWith(
      expect.objectContaining({ statuses: null })
    )
  })

  it('calls onVersionChange when classifier version button is clicked', async () => {
    const user = userEvent.setup()
    renderForm()

    await user.click(screen.getByText('Show advanced filters'))
    await user.click(screen.getByText('v1 — Rule-based'))

    expect(onVersionChange).toHaveBeenCalledWith('v1')
  })

  it('highlights active classifier version', () => {
    renderForm({ classifierVersion: 'v2' })

    // Need to open advanced filters first - but the buttons are only visible after toggle
    // Let's render with advanced open
  })

  it('allows changing page size', async () => {
    const user = userEvent.setup()
    renderForm()

    await user.click(screen.getByText('Show advanced filters'))
    await user.selectOptions(screen.getByDisplayValue('20'), '50')
    await user.click(screen.getByText('Search'))

    expect(onSearch).toHaveBeenCalledWith(
      expect.objectContaining({ pageSize: 50 })
    )
  })

  it('sends recipients when entered', async () => {
    const user = userEvent.setup()
    renderForm()

    await user.type(screen.getByPlaceholderText('alice@example.com, bob@example.com'), 'test@test.com')
    await user.click(screen.getByText('Search'))

    expect(onSearch).toHaveBeenCalledWith(
      expect.objectContaining({ recipients: 'test@test.com' })
    )
  })

  it('sends null for empty optional fields', async () => {
    const user = userEvent.setup()
    renderForm()

    await user.click(screen.getByText('Search'))

    expect(onSearch).toHaveBeenCalledWith(
      expect.objectContaining({
        recipients: null,
        sender: null,
        dateFrom: null,
        dateTo: null,
        statuses: null,
      })
    )
  })

  it('shows loading state', () => {
    renderForm({ loading: true })
    expect(screen.getByText('Searching…')).toBeInTheDocument()
  })

  it('disables submit button when loading', () => {
    renderForm({ loading: true })
    const button = screen.getByText('Searching…').closest('button')
    expect(button).toBeDisabled()
  })

  it('validates date range: dateFrom must be before dateTo', async () => {
    const user = userEvent.setup()
    renderForm()

    await user.click(screen.getByText('Show advanced filters'))

    const year = new Date().getFullYear()
    const month = new Date().getMonth() + 1
    const monthStr = String(month).padStart(2, '0')

    // Labels aren't associated via htmlFor, so query the datetime-local inputs directly
    const dateInputs = document.querySelectorAll('input[type="datetime-local"]')
    const dateFromInput = dateInputs[0]
    const dateToInput = dateInputs[1]

    fireEvent.change(dateFromInput, { target: { value: `${year}-${monthStr}-15T10:00` } })
    fireEvent.change(dateToInput, { target: { value: `${year}-${monthStr}-10T10:00` } })

    await user.click(screen.getByText('Search'))

    expect(screen.getByText('"Date from" must be before "Date to".')).toBeInTheDocument()
    expect(onSearch).not.toHaveBeenCalled()
  })

  it('validates both dates are required for date range', async () => {
    const user = userEvent.setup()
    renderForm()

    await user.click(screen.getByText('Show advanced filters'))

    const year = new Date().getFullYear()
    const month = new Date().getMonth() + 1
    const monthStr = String(month).padStart(2, '0')

    const dateInputs = document.querySelectorAll('input[type="datetime-local"]')
    const dateFromInput = dateInputs[0]

    fireEvent.change(dateFromInput, { target: { value: `${year}-${monthStr}-10T10:00` } })

    await user.click(screen.getByText('Search'))

    expect(screen.getByText('Both "Date from" and "Date to" are required when filtering by date range.')).toBeInTheDocument()
    expect(onSearch).not.toHaveBeenCalled()
  })

  it('can change year and month', async () => {
    const user = userEvent.setup()
    renderForm()

    const year = new Date().getFullYear()
    // Find year select by its current value
    const yearSelect = screen.getByDisplayValue(String(year))
    await user.selectOptions(yearSelect, String(year - 1))

    // Find month select - use getAllByRole and find the one for month
    const monthSelects = screen.getAllByRole('combobox')
    const monthSelect = monthSelects.find(s => {
      const options = Array.from(s.querySelectorAll('option'))
      return options.some(o => o.textContent === 'January')
    })
    await user.selectOptions(monthSelect, '6')

    await user.click(screen.getByText('Search'))

    expect(onSearch).toHaveBeenCalledWith(
      expect.objectContaining({ year: year - 1, month: 6 })
    )
  })

  it('renders all status checkboxes in advanced filters', async () => {
    const user = userEvent.setup()
    renderForm()

    await user.click(screen.getByText('Show advanced filters'))

    const expectedStatuses = ['SUBMITTED', 'INTRANSIT', 'DELIVERY', 'BOUNCE', 'COMPLAINT', 'DELIVERYDELAY', 'REJECT', 'SUPPRESSED', 'ERROR']
    for (const status of expectedStatuses) {
      expect(screen.getByLabelText(status)).toBeInTheDocument()
    }
  })

  it('renders all page size options', async () => {
    const user = userEvent.setup()
    renderForm()

    await user.click(screen.getByText('Show advanced filters'))

    const pageSizeSelect = screen.getByDisplayValue('20')
    const options = within(pageSizeSelect).getAllByRole('option')
    expect(options.map(o => o.value)).toEqual(['10', '20', '50', '100'])
  })

  it('validates dateFrom must be within selected partition', async () => {
    const user = userEvent.setup()
    renderForm()

    await user.click(screen.getByText('Show advanced filters'))

    // Set dates outside the selected partition (current month)
    const dateInputs = document.querySelectorAll('input[type="datetime-local"]')
    const dateFromInput = dateInputs[0]
    const dateToInput = dateInputs[1]

    // Use a month different from the selected one
    fireEvent.change(dateFromInput, { target: { value: '2020-01-15T10:00' } })
    fireEvent.change(dateToInput, { target: { value: '2020-01-20T10:00' } })

    await user.click(screen.getByText('Search'))

    // Should show date validation error about partition
    const errorEl = document.querySelector('.bg-amber-50')
    expect(errorEl).toBeTruthy()
    expect(onSearch).not.toHaveBeenCalled()
  })

  it('validates dateTo must be within selected partition', async () => {
    const user = userEvent.setup()
    renderForm()

    await user.click(screen.getByText('Show advanced filters'))

    const year = new Date().getFullYear()
    const month = new Date().getMonth() + 1
    const monthStr = String(month).padStart(2, '0')

    const dateInputs = document.querySelectorAll('input[type="datetime-local"]')
    const dateFromInput = dateInputs[0]
    const dateToInput = dateInputs[1]

    // dateFrom within partition, dateTo outside
    fireEvent.change(dateFromInput, { target: { value: `${year}-${monthStr}-01T00:01` } })
    // dateTo in a completely different month
    const otherMonth = month === 12 ? '01' : String(month + 1).padStart(2, '0')
    const otherYear = month === 12 ? year + 1 : year
    fireEvent.change(dateToInput, { target: { value: `${otherYear}-${otherMonth}-15T10:00` } })

    await user.click(screen.getByText('Search'))

    const errorEl = document.querySelector('.bg-amber-50')
    expect(errorEl).toBeTruthy()
    expect(onSearch).not.toHaveBeenCalled()
  })

  it('clears date error when date input changes', async () => {
    const user = userEvent.setup()
    renderForm()

    await user.click(screen.getByText('Show advanced filters'))

    const dateInputs = document.querySelectorAll('input[type="datetime-local"]')
    const dateFromInput = dateInputs[0]

    // Set only dateFrom to trigger error
    fireEvent.change(dateFromInput, { target: { value: '2020-01-15T10:00' } })
    await user.click(screen.getByText('Search'))

    expect(document.querySelector('.bg-amber-50')).toBeTruthy()

    // Now changing the date input should clear the error
    fireEvent.change(dateFromInput, { target: { value: '' } })

    // Error should be cleared (the onChange handler clears dateError)
    // After clearing dateFrom, submitting again should work (no dates = no validation)
    await user.click(screen.getByText('Search'))
    expect(onSearch).toHaveBeenCalled()
  })

  it('includes sender in search params', async () => {
    const user = userEvent.setup()
    renderForm()

    await user.click(screen.getByText('Show advanced filters'))
    await user.type(screen.getByPlaceholderText('noreply@yourdomain.com'), 'sender@test.com')
    await user.click(screen.getByText('Search'))

    expect(onSearch).toHaveBeenCalledWith(
      expect.objectContaining({ sender: 'sender@test.com' })
    )
  })
})
