import axios from 'axios'

// Still used by the mock API files while they return fake data.
export const delay = (value, ms = 300) => new Promise((resolve) => setTimeout(() => resolve(value), ms))

// Every real call goes through this. withCredentials keeps the login cookie.
export const http = axios.create({ baseURL: '/api', withCredentials: true })

/**
 * Every failed call rejects with an ApiError:
 *   code    'VALIDATION', 'UNAUTHORIZED', 'CONFLICT', 'DEVICE_BLOCKED', ... or 'NETWORK'
 *   status  the HTTP status (0 when the server could not be reached)
 *   message text that is safe to show
 *   fields  { fieldName: message } for form errors, {} otherwise
 */
export class ApiError extends Error {
  constructor({ code, status, message, fields = {} }) {
    super(message)
    this.code = code
    this.status = status
    this.fields = fields
  }
}

http.interceptors.response.use(
  (response) => response,
  (error) => {
    if (!error.response) {
      return Promise.reject(
        new ApiError({ code: 'NETWORK', status: 0, message: 'Cannot reach the server. Is the backend running?' }),
      )
    }
    const { status, data } = error.response
    const body = data && data.error ? data.error : {}
    // Some backend routes still send VALIDATION_ERROR. Treat both as VALIDATION.
    const code = body.code === 'VALIDATION_ERROR' ? 'VALIDATION' : body.code || 'SERVER'
    return Promise.reject(
      new ApiError({
        code,
        status,
        message: body.message || 'Something went wrong. Please try again.',
        fields: body.fields || {},
      }),
    )
  },
)