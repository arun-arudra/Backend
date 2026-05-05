import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import axios from 'axios'
import Login from '../components/Login'

vi.mock('axios')

describe('Login Component', () => {
  const mockOnLogin = vi.fn()
  const mockOnToggle = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders login form', () => {
    render(<Login onLogin={mockOnLogin} onToggle={mockOnToggle} />)
    
    expect(screen.getByText('Login to Social Feed')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Enter your username')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Enter your password')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /login/i })).toBeInTheDocument()
  })

  it('handles successful login', async () => {
    const mockResponse = {
      data: {
        token: 'test-token',
        user: { id: 1, username: 'testuser' }
      }
    }
    axios.post.mockResolvedValueOnce(mockResponse)

    render(<Login onLogin={mockOnLogin} onToggle={mockOnToggle} />)
    
    fireEvent.change(screen.getByPlaceholderText('Enter your username'), {
      target: { value: 'testuser' }
    })
    fireEvent.change(screen.getByPlaceholderText('Enter your password'), {
      target: { value: 'password123' }
    })
    fireEvent.click(screen.getByRole('button', { name: /login/i }))

    await waitFor(() => {
      expect(mockOnLogin).toHaveBeenCalledWith('test-token', { id: 1, username: 'testuser' })
    })
  })

  it('handles login error', async () => {
    axios.post.mockRejectedValueOnce({
      response: { data: { error: 'Invalid credentials' } }
    })

    render(<Login onLogin={mockOnLogin} onToggle={mockOnToggle} />)
    
    fireEvent.change(screen.getByPlaceholderText('Enter your username'), {
      target: { value: 'wronguser' }
    })
    fireEvent.change(screen.getByPlaceholderText('Enter your password'), {
      target: { value: 'wrongpass' }
    })
    fireEvent.click(screen.getByRole('button', { name: /login/i }))

    await waitFor(() => {
      expect(screen.getByText('Invalid credentials')).toBeInTheDocument()
    })
  })

  it('toggles to signup form', () => {
    render(<Login onLogin={mockOnLogin} onToggle={mockOnToggle} />)
    
    fireEvent.click(screen.getByText('Sign up'))
    expect(mockOnToggle).toHaveBeenCalled()
  })

  it('disables button while loading', async () => {
    axios.post.mockImplementation(() => new Promise(() => {})) // Never resolves

    render(<Login onLogin={mockOnLogin} onToggle={mockOnToggle} />)
    
    fireEvent.change(screen.getByPlaceholderText('Enter your username'), {
      target: { value: 'testuser' }
    })
    fireEvent.change(screen.getByPlaceholderText('Enter your password'), {
      target: { value: 'password123' }
    })
    fireEvent.click(screen.getByRole('button', { name: /login/i }))

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /logging in/i })).toBeDisabled()
    })
  })
})
