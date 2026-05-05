import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import App from '../App'

vi.mock('axios')

describe('App Component', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.getItem.mockReturnValue(null)
  })

  it('renders login page when not authenticated', () => {
    render(<App />)
    expect(screen.getByText('Login to Social Feed')).toBeInTheDocument()
  })

  it('shows signup form when toggled', async () => {
    render(<App />)
    
    const signupLink = screen.getByText('Sign up')
    fireEvent.click(signupLink)
    
    await waitFor(() => {
      expect(screen.getByText('Create Account')).toBeInTheDocument()
    })
  })
})
