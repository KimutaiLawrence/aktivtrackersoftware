import axios from 'axios'
import router from '../router'

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://aktivtrackerbackend.vercel.app'

const api = axios.create({
  baseURL: API_BASE_URL,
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

// One refresh at a time: requests that fail together wait for the same refresh
let refreshPromise = null

const refreshAccessToken = async () => {
  const refreshToken = localStorage.getItem('refresh_token')
  if (!refreshToken) throw new Error('No refresh token')
  const { data } = await axios.post(`${API_BASE_URL}/api/v1/auth/refresh`, { refresh_token: refreshToken })
  localStorage.setItem('access_token', data.access_token)
  if (data.refresh_token) localStorage.setItem('refresh_token', data.refresh_token)
  window.dispatchEvent(new CustomEvent('auth:tokens', { detail: data }))
  return data.access_token
}

// Response interceptor
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config || {}
    const isAuthCall = originalRequest.url?.includes('/auth/login') || originalRequest.url?.includes('/auth/refresh')

    if (error.response?.status === 401 && !originalRequest._retry && !isAuthCall) {
      originalRequest._retry = true
      try {
        refreshPromise = refreshPromise || refreshAccessToken().finally(() => { refreshPromise = null })
        const accessToken = await refreshPromise
        originalRequest.headers = { ...originalRequest.headers, Authorization: `Bearer ${accessToken}` }
        return api(originalRequest)
      } catch (refreshError) {
        localStorage.removeItem('access_token')
        localStorage.removeItem('refresh_token')
        localStorage.removeItem('user')
        window.dispatchEvent(new CustomEvent('auth:logout'))
        const current = router.currentRoute.value
        if (current?.name !== 'login') {
          router.push({ name: 'login', query: { redirect: current?.fullPath } })
        }
      }
    }

    return Promise.reject(error)
  }
)

export default api
