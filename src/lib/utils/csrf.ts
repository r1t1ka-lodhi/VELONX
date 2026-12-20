/**
 * CSRF Token Utilities for Client-Side
 * Provides helpers for fetching and including CSRF tokens in requests
 */

const TOKEN_CACHE_MS = 23 * 60 * 60 * 1000
let cachedToken: { value: string; expiresAt: number } | null = null
let pendingToken: Promise<string> | null = null

/**
 * Fetch CSRF token from the server
 */
async function requestCSRFToken(): Promise<string> {
  try {
    const response = await fetch('/api/csrf', {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    })
    
    if (!response.ok) {
      throw new Error('Failed to fetch CSRF token')
    }
    
    const data = await response.json()
    
    if (data.success && data.data?.csrfToken) {
      const value: string = data.data.csrfToken
      cachedToken = { value, expiresAt: Date.now() + TOKEN_CACHE_MS }
      return value
    }
    
    throw new Error('Invalid CSRF token response')
  } catch (error) {
    console.error('[CSRF] Error fetching token:', error)
    throw error
  }
}

export function fetchCSRFToken(): Promise<string> {
  pendingToken ??= requestCSRFToken().finally(() => {
    pendingToken = null
  })
  return pendingToken
}

/**
 * Get CSRF token (from cache or fetch new one)
 */
export async function getCSRFToken(): Promise<string> {
  if (pendingToken) {
    return pendingToken
  }
  if (cachedToken && cachedToken.expiresAt > Date.now()) {
    return cachedToken.value
  }
  
  return fetchCSRFToken()
}

/**
 * Clear cached CSRF token (useful after logout or token expiry)
 */
export function clearCSRFToken(): void {
  cachedToken = null
}

/**
 * Create fetch options with CSRF token
 */
export async function withCSRFToken(
  options: RequestInit = {}
): Promise<RequestInit> {
  const token = await getCSRFToken()
  
  return {
    ...options,
    headers: {
      ...options.headers,
      'x-csrf-token': token,
    },
    credentials: 'include',
  }
}

/**
 * Fetch wrapper that automatically includes CSRF token for state-changing requests
 * Refreshes the token only when the middleware rejected the request before it ran.
 */
export async function secureFetch(
  url: string,
  options: RequestInit = {},
): Promise<Response> {
  const method = options.method?.toUpperCase() || 'GET'
  const isStateChanging = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)

  if (!isStateChanging) return fetch(url, options)

  const requestOptions = await withCSRFToken(options)
  const response = await fetch(url, requestOptions)
  if (response.status !== 403) return response

  const rejection = await response.clone().json().catch(() => null)
  if (rejection?.code !== 'INVALID_CSRF_TOKEN' &&
      rejection?.error !== 'Invalid or missing CSRF token. Please refresh the page and try again.') {
    return response
  }

  if (cachedToken?.value === new Headers(requestOptions.headers).get('x-csrf-token')) {
    clearCSRFToken()
  }
  return fetch(url, await withCSRFToken(options))
}
