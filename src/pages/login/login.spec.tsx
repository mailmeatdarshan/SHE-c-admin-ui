import { describe, expect, it, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import LoginPage from './login'
import * as api from '@/http/api'

const renderLoginPage = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

describe("Login page", () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it("should render the required fields", () => {
    renderLoginPage()
    expect(screen.getByPlaceholderText(/Username or email|admin@she\.space/i)).toBeInTheDocument()
    expect(screen.getByPlaceholderText("Password")).toBeInTheDocument()
    expect(screen.getByRole("checkbox", { name: "Remember me" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Sign In" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Forgot Password?" })).toBeInTheDocument()
  })

  it("should display backend error message instead of raw Axios status text", async () => {
    vi.spyOn(api, 'login').mockRejectedValue({
      message: 'Request failed with status code 400',
      response: {
        status: 400,
        data: {
          errors: [{ msg: 'Email or password does not match' }],
        },
      },
    })

    renderLoginPage()
    fireEvent.change(screen.getByPlaceholderText(/Username or email|admin@she\.space/i), {
      target: { value: 'wrong@example.com' },
    })
    fireEvent.change(screen.getByPlaceholderText('Password'), {
      target: { value: 'wrongpass' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }))

    await waitFor(() => {
      expect(screen.getByText('Email or password does not match')).toBeInTheDocument()
    })
    expect(screen.queryByText(/Request failed with status code 400/i)).not.toBeInTheDocument()
  })
})
