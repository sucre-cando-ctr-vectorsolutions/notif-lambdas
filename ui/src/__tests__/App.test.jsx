import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

// Mock the heavy page components but keep App itself unmocked
vi.mock('../components/NotifLookup', () => ({
  default: () => <div data-testid="notif-lookup">NotifLookup Page</div>,
}))
vi.mock('../pages/RuleEditor', () => ({
  default: () => <div data-testid="rule-editor">RuleEditor Page</div>,
}))

import App from '../App'

describe('App routing', () => {
  it('renders NotifLookup at /', () => {
    window.history.pushState({}, '', '/')
    render(<App />)
    expect(screen.getByTestId('notif-lookup')).toBeInTheDocument()
  })

  it('renders the health page at /health', () => {
    window.history.pushState({}, '', '/health')
    render(<App />)
    expect(screen.getByText('OK')).toBeInTheDocument()
  })

  it('renders RuleEditor at /editor', () => {
    window.history.pushState({}, '', '/editor')
    render(<App />)
    expect(screen.getByTestId('rule-editor')).toBeInTheDocument()
  })
})
