import axios from 'axios'
import router from '../router'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'https://aktivtrackerbackend.vercel.app',
  headers: {
    'Content-Type': 'application/json',
  },
})

const pad = (n) => String(n).padStart(2, '0')

// Make JSON bodies safe for the API: a date picked in a calendar arrives as a
// Date at local midnight and must go as YYYY-MM-DD (a full ISO string shifts
// the day in some timezones and fails date validation). Other Dates go as ISO.
// Empty strings from cleared inputs become null so optional enums validate.
export const normalizePayload = (value) => {
  if (value instanceof Date) {
    if (isNaN(value)) return null
    const midnight = value.getHours() === 0 && value.getMinutes() === 0 && value.getSeconds() === 0
    return midnight
      ? `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`
      : value.toISOString()
  }
  if (value === '') return null
  if (Array.isArray(value)) return value.map(normalizePayload)
  if (value && typeof value === 'object' && !(value instanceof FormData) && !(value instanceof Blob)) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, normalizePayload(v)]))
  }
  return value
}

// Request interceptor
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    if (config.data && typeof config.data === 'object') {
      config.data = normalizePayload(config.data)
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// Response interceptor
api.interceptors.response.use(
  (response) => {
    return response
  },
  async (error) => {
    const originalRequest = error.config

    // If the error status is 401 and there is no originalRequest._retry flag,
    // it means the token has expired and we need to refresh it
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true

      try {
        const refreshToken = localStorage.getItem('refresh_token')
        if (refreshToken) {
          const response = await axios.post(
            `${import.meta.env.VITE_API_BASE_URL}/api/v1/auth/refresh`,
            { refresh_token: refreshToken }
          )
          const { access_token } = response.data
          localStorage.setItem('access_token', access_token)
          originalRequest.headers.Authorization = `Bearer ${access_token}`
          return api(originalRequest)
        }
      } catch (error) {
        // If refresh fails, logout user
        localStorage.removeItem('access_token')
        localStorage.removeItem('refresh_token')
        localStorage.removeItem('user')
        router.push('/login')
      }
    }

    return Promise.reject(error)
  }
)

export default api
