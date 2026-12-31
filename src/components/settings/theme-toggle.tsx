'use client'

import { useTheme } from 'next-themes'
import { useSyncExternalStore } from 'react'

const OPTIONS = [
  { value: 'light', label: 'בהיר' },
  { value: 'system', label: 'מערכת' },
  { value: 'dark', label: 'כהה' },
] as const

// useSyncExternalStore-based mount guard — avoids the setState-in-effect lint rule
function useIsMounted() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  )
}

export function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const mounted = useIsMounted()

  return (
    <div
      className="flex rounded-xl border border-border bg-muted p-0.5 gap-0.5"
      role="group"
      aria-label="ערכת צבעים"
    >
      {OPTIONS.map(({ value, label }) => {
        const active = mounted && theme === value
        return (
          <button
            key={value}
            type="button"
            onClick={() => setTheme(value)}
            aria-pressed={active}
            className={[
              'flex-1 rounded-[0.6rem] px-3 py-1.5 text-sm font-medium transition-colors',
              active
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground',
            ].join(' ')}
          >
            {label}
          </button>
        )
      })}
    </div>
  )
}
