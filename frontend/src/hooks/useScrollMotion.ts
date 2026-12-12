import { useEffect, useRef } from 'react'

export function useScrollMotion() {
  const targetRef = useRef<HTMLElement | null>(null)
  const lastScrollY = useRef(0)
  const lastDir = useRef<'up' | 'down' | null>(null)
  const isBouncing = useRef(false)
  const lastBounceAt = useRef(0)
  const isFading = useRef(false)
  const lastFadeAt = useRef(0)
  const touchStartY = useRef<number | null>(null)

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReduced) return

    const triggerBounce = (edge: 'top' | 'bottom') => {
      const el = targetRef.current
      if (!el || typeof el.animate !== 'function') return
      const now = performance.now()
      if (isBouncing.current || now - lastBounceAt.current < 820) return

      isBouncing.current = true
      lastBounceAt.current = now
      // Generous, seamless spring amplitude (28px) with longer 740ms settle
      const amp = edge === 'top' ? 28 : -28

      const anim = el.animate(
        [
          { transform: 'translate3d(0, 0, 0)' },
          { transform: `translate3d(0, ${amp}px, 0)`, offset: 0.34 },
          { transform: `translate3d(0, ${-amp * 0.28}px, 0)`, offset: 0.66 },
          { transform: `translate3d(0, ${amp * 0.08}px, 0)`, offset: 0.85 },
          { transform: 'translate3d(0, 0, 0)' },
        ],
        {
          duration: 740,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        }
      )
      anim.onfinish = () => {
        isBouncing.current = false
      }
      anim.oncancel = () => {
        isBouncing.current = false
      }
    }

    const triggerSlowReverseFade = () => {
      const el = targetRef.current
      if (!el || typeof el.animate !== 'function') return
      const now = performance.now()
      if (isFading.current || now - lastFadeAt.current < 980) return

      isFading.current = true
      lastFadeAt.current = now
      const anim = el.animate(
        [
          { opacity: 1 },
          { opacity: 0.78, offset: 0.32 },
          { opacity: 0.92, offset: 0.72 },
          { opacity: 1 },
        ],
        {
          duration: 1050,
          easing: 'cubic-bezier(0.37, 0, 0.63, 1)',
        }
      )
      anim.onfinish = () => {
        isFading.current = false
      }
      anim.oncancel = () => {
        isFading.current = false
      }
    }

    const onScroll = () => {
      const y = window.scrollY
      const delta = y - lastScrollY.current
      if (Math.abs(delta) > 20) {
        const dir: 'up' | 'down' = delta > 0 ? 'down' : 'up'
        if (lastDir.current && lastDir.current !== dir) {
          triggerSlowReverseFade()
        }
        lastDir.current = dir
        lastScrollY.current = y
      }
    }

    const onWheel = (e: WheelEvent) => {
      const y = window.scrollY
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
      if (y <= 1 && e.deltaY < -14) {
        triggerBounce('top')
      } else if (y >= maxScroll - 2 && e.deltaY > 14) {
        triggerBounce('bottom')
      }
    }

    const onTouchStart = (e: TouchEvent) => {
      touchStartY.current = e.touches[0]?.clientY ?? null
    }

    const onTouchEnd = (e: TouchEvent) => {
      if (touchStartY.current === null) return
      const endY = e.changedTouches[0]?.clientY ?? touchStartY.current
      const dy = endY - touchStartY.current
      const y = window.scrollY
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
      if (y <= 1 && dy > 30) {
        triggerBounce('top')
      } else if (y >= maxScroll - 2 && dy < -30) {
        triggerBounce('bottom')
      }
      touchStartY.current = null
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('wheel', onWheel, { passive: true })
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchend', onTouchEnd, { passive: true })

    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchend', onTouchEnd)
    }
  }, [])

  return targetRef
}
