import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import axios from 'axios'
import Signup from '../components/Signup'

vi.mock('axios')

describe('Signup Component', () => {
  const mockOnLogin = vi.fn()
  const mockOnToggle = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders signup form', () => {
    render(<Signup onLogin={mockOnLogin} onToggle={mockOnToggle} />)
    
    expect(screen.getByText('Create Account')).toBeInTheDocument()
    expect(screen.getByPlaceholderText(/choose a username/i)).toBeInTheDocument()
    expect(screen.getByPlaceholderText(/choose a password/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /sign up/i })).toBeInTheDocument()
  })

  it('handles successful signup', async () => {
    const mockResponse = {
      data: {
        token: 'test-token',
        user: { id: 1, username: 'newuser' }
      }
    }
    axios.post.mockResolvedValueOnce(mockResponse)

    render(<Signup onLogin={mockOnLogin} onToggle={mockOnToggle} />)
    
    fireEvent.change(screen.getByPlaceholderText(/choose a username/i), {
      target: { value: 'newuser' }
    })
    fireEvent.change(screen.getByPlaceholderText(/choose a password/i), {
      target: { value: 'password123' }
    })
    fireEvent.click(screen.getByRole('button', { name: /sign up/i }))

    await waitFor(() => {
      expect(mockOnLogin).toHaveBeenCalledWith('test-token', { id: 1, username: 'newuser' })
    })
  })

  it('handles signup error', async () => {
    axios.post.mockRejectedValueOnce({
      response: { data: { error: 'Username already exists' } }
    })

    render(<Signup onLogin={mockOnLogin} onToggle={mockOnToggle} />)
    
    fireEvent.change(screen.getByPlaceholderText(/choose a username/i), {
      target: { value: 'existinguser' }
    })
    fireEvent.change(screen.getByPlaceholderText(/choose a password/i), {
      target: { value: 'password123' }
    })
    fireEvent.click(screen.getByRole('button', { name: /sign up/i }))

    await waitFor(() => {
      expect(screen.getByText('Username already exists')).toBeInTheDocument()
    })
  })

  it('toggles to login form', () => {
    render(<Signup onLogin={mockOnLogin} onToggle={mockOnToggle} />)
    
    fireEvent.click(screen.getByText('Login'))
    expect(mockOnToggle).toHaveBeenCalled()
  })
})
