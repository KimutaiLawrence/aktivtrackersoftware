import { defineStore } from 'pinia'
import { ref } from 'vue'

/**
 * Single source of truth for light/dark mode.
 * Light by default; the choice is saved per browser. Applies both the
 * Tailwind class ("dark") and the PrimeVue selector class ("dark-mode")
 * to <html>, so every page and component switches together.
 */
export const THEME_KEY = 'aktiv:theme'

export const applyTheme = (dark) => {
  const root = document.documentElement
  root.classList.toggle('dark', dark)
  root.classList.toggle('dark-mode', dark)
  root.style.colorScheme = dark ? 'dark' : 'light'
}

export const useThemeStore = defineStore('theme', () => {
  const isDark = ref(localStorage.getItem(THEME_KEY) === 'dark')

  const setDark = (dark) => {
    isDark.value = !!dark
    localStorage.setItem(THEME_KEY, isDark.value ? 'dark' : 'light')
    applyTheme(isDark.value)
  }
  const toggle = () => setDark(!isDark.value)
  const init = () => applyTheme(isDark.value)

  return { isDark, setDark, toggle, init }
})
