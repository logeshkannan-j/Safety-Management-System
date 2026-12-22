import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { ThemeMode } from './types'

interface ThemeContextValue {
  theme: ThemeMode
  resolvedTheme: 'dark' | 'light'
  setTheme: (theme: ThemeMode) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)
const STORAGE_KEY = 'sentrava.theme'

function getSystemTheme(): 'dark' | 'light' {
  if (typeof window === 'undefined') return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY)
      if (stored === 'dark' || stored === 'light' || stored === 'system') return stored
    } catch { /* ignore */ }
    return 'light'
  })
  const [systemTheme, setSystemTheme] = useState<'dark' | 'light'>(getSystemTheme)
  const resolvedTheme = theme === 'system' ? systemTheme : theme

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const listener = () => setSystemTheme(media.matches ? 'dark' : 'light')
    media.addEventListener('change', listener)
    return () => media.removeEventListener('change', listener)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme
    document.documentElement.style.colorScheme = resolvedTheme
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', resolvedTheme === 'dark' ? '#0e1524' : '#f2f1fa')
  }, [resolvedTheme])

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next)
    try { window.localStorage.setItem(STORAGE_KEY, next) } catch { /* ignore */ }
  }, [])

  const value = useMemo(() => ({ theme, resolvedTheme, setTheme }), [theme, resolvedTheme, setTheme])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme must be used inside ThemeProvider')
  return context
}

export function chartPalette(resolved: 'dark' | 'light') {
  return resolved === 'dark'
    ? { gold: '#8DB9F0', blue: '#6FA8E8', green: '#5FD3AE', red: '#F08A8A', violet: '#C9C2F2', orange: '#F5B69E', slate: '#8391A8', grid: '#2A3955', axis: '#8E9AB2', tooltipBg: '#1D2A43', tooltipBorder: '#354563', text: '#F3F2FB' }
    : { gold: '#2F659D', blue: '#5B93CF', green: '#177A5E', red: '#C24A4A', violet: '#7C69C9', orange: '#C97A55', slate: '#7B849B', grid: '#E4E1F2', axis: '#6B7590', tooltipBg: '#FFFFFF', tooltipBorder: '#DAD6EC', text: '#1F2438' }
}
