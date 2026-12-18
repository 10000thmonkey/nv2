'use client'
import { useEffect, useState } from 'react'

// Shared behaviour of every popup on the site (pricing, reviews, cabin detail, photo).

let scrollLocks = 0
let saved = { overflow: '', paddingRight: '' }

/** Locks page scrolling while active. Nested popups (detail modal + photo) share one lock,
 *  so closing the photo does not unlock the page under a still-open modal. */
export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return
    if (scrollLocks++ === 0) {
      const body = document.body
      saved = { overflow: body.style.overflow, paddingRight: body.style.paddingRight }
      const scrollbar = window.innerWidth - document.documentElement.clientWidth
      body.style.overflow = 'hidden'
      if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`
    }
    return () => {
      if (--scrollLocks > 0) return
      scrollLocks = 0
      document.body.style.overflow = saved.overflow
      document.body.style.paddingRight = saved.paddingRight
    }
  }, [active])
}

/** Old theme timing (framework.less: nv-modal): the backdrop fades in 150 ms and the dialog
 *  settles in 300 ms, both cubic-bezier(.16, 1, .3, 1). Closing plays the same in reverse,
 *  so the popup stays mounted until its exit transition has finished. */
export const MODAL_EXIT_MS = 300

export function useModalTransition(open: boolean) {
  const [mounted, setMounted] = useState(open)
  const [shown, setShown] = useState(false)
  useEffect(() => {
    if (open) {
      setMounted(true)
      // Two frames: the first paints the closed state, the second starts the transition.
      let second = 0
      const first = requestAnimationFrame(() => { second = requestAnimationFrame(() => setShown(true)) })
      return () => { cancelAnimationFrame(first); cancelAnimationFrame(second) }
    }
    setShown(false)
    const timer = window.setTimeout(() => setMounted(false), MODAL_EXIT_MS)
    return () => window.clearTimeout(timer)
  }, [open])
  return { mounted, shown, stateClass: shown ? ' is-open' : '' }
}
