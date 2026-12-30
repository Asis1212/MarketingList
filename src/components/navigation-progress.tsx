'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'

export function NavigationProgress() {
  const pathname = usePathname()
  const [visible, setVisible] = useState(false)
  const [width, setWidth] = useState(0)
  const prevPathname = useRef(pathname)
  const fillTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (pathname === prevPathname.current) return

    // New navigation started — clear any in-flight timers
    if (fillTimer.current) clearTimeout(fillTimer.current)
    if (hideTimer.current) clearTimeout(hideTimer.current)

    prevPathname.current = pathname

    // Snap to 100% and fade out
    setWidth(100)
    hideTimer.current = setTimeout(() => {
      setVisible(false)
      setWidth(0)
    }, 300)
  }, [pathname])

  // On mount, arm a timer so if the first navigation fires we start the bar
  useEffect(() => {
    function handleClick() {
      if (fillTimer.current) clearTimeout(fillTimer.current)
      if (hideTimer.current) clearTimeout(hideTimer.current)

      setVisible(true)
      setWidth(0)

      // Ramp to 72% quickly, then hold
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setWidth(72)
        })
      })
    }

    // Listen on all anchor clicks so the bar starts the moment the user taps
    document.addEventListener('click', handleAnchorClick)

    function handleAnchorClick(e: MouseEvent) {
      const anchor = (e.target as Element).closest('a[href]')
      if (!anchor) return
      const href = anchor.getAttribute('href')
      // Only internal, non-hash navigation
      if (!href || href.startsWith('#') || href.startsWith('http')) return
      if (href === window.location.pathname) return
      handleClick()
    }

    return () => {
      document.removeEventListener('click', handleAnchorClick)
      // eslint-disable-next-line react-hooks/exhaustive-deps
      const ft = fillTimer.current
      const ht = hideTimer.current
      if (ft) clearTimeout(ft)
      if (ht) clearTimeout(ht)
    }
  }, [])

  if (!visible) return null

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed start-0 top-0 z-[9999] h-[3px] w-full"
    >
      <div
        className="h-full bg-primary transition-all"
        style={{
          width: `${width}%`,
          transitionDuration: width === 100 ? '150ms' : '300ms',
          transitionTimingFunction: width === 100 ? 'ease-in' : 'ease-out',
          opacity: visible ? 1 : 0,
        }}
      />
    </div>
  )
}
