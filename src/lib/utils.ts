export { cn } from "cn"

/**
 * Extracts a human-readable error message from an Axios/API error payload,
 * preferring structured backend messages over generic HTTP status strings.
 */
export const extractApiErrorMessage = (err: unknown, fallback: string): string => {
  const axiosErr = err as {
    response?: {
      data?: {
        errors?: Array<{ msg?: string }>
        message?: string
        error?: string
      }
    }
    message?: string
  }

  return (
    axiosErr.response?.data?.errors?.[0]?.msg ||
    axiosErr.response?.data?.message ||
    axiosErr.response?.data?.error ||
    (axiosErr.response ? fallback : axiosErr.message) ||
    fallback
  )
}

