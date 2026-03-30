import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import Header from '../Header/Header'

function renderHeader(initialRoute = '/') {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <Header />
    </MemoryRouter>
  )
}

describe('Header', () => {
  it('renders the brand name', () => {
    renderHeader()
    expect(screen.getByText('Lookup SafeLMS Emails')).toBeInTheDocument()
  })

  it('renders navigation links', () => {
    renderHeader()
    expect(screen.getByText('Lookup')).toBeInTheDocument()
    expect(screen.getByText('Rule Editor')).toBeInTheDocument()
  })

  it('links to the correct routes', () => {
    renderHeader()
    const lookupLink = screen.getByText('Lookup').closest('a')
    expect(lookupLink).toHaveAttribute('href', '/')

    const editorLink = screen.getByText('Rule Editor').closest('a')
    expect(editorLink).toHaveAttribute('href', '/editor')
  })

  it('highlights the active route (Lookup on /)', () => {
    renderHeader('/')
    const lookupLink = screen.getByText('Lookup').closest('a')
    expect(lookupLink.className).toContain('bg-blue-50')
  })

  it('highlights the active route (Editor on /editor)', () => {
    renderHeader('/editor')
    const editorLink = screen.getByText('Rule Editor').closest('a')
    expect(editorLink.className).toContain('bg-blue-50')
  })

  it('renders the logo image', () => {
    renderHeader()
    const img = screen.getByAltText('Vector Solutions')
    expect(img).toBeInTheDocument()
    expect(img).toHaveAttribute('src', './vs-logo.png')
  })
})
