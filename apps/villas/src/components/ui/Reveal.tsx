'use client'

import { useRef } from 'react'
import { cn } from '@/lib/utils/cn'
import { gsap, ScrollTrigger, useGSAP, prefersReducedMotion } from '@/lib/gsap'

interface RevealProps {
  children: React.ReactNode
  className?: string
  /** Extra delay in ms before the animation starts */
  delay?: number
  /**
   * fade: gentle rise + fade (default)
   * clip: image-style reveal — the block unclips from a shrunken inset while
   *       its content scales down slightly
   */
  variant?: 'fade' | 'clip'
  /** If set, animates the element's children one by one with this stagger (s) */
  stagger?: number
}

export function Reveal({
  children,
  className,
  delay = 0,
  variant = 'fade',
  stagger,
}: RevealProps) {
  const ref = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      const el = ref.current
      if (!el || prefersReducedMotion()) return

      const trigger = {
        trigger: el,
        start: 'top 88%',
        once: true,
      } as const

      let tween: gsap.core.Tween | gsap.core.Timeline

      if (variant === 'clip') {
        const inner = el.querySelector('img') ?? el.firstElementChild ?? el
        tween = gsap
          .timeline({ scrollTrigger: trigger })
          .fromTo(
            el,
            { clipPath: 'inset(14% 8% 14% 8% round 16px)', opacity: 0 },
            {
              clipPath: 'inset(0% 0% 0% 0% round 16px)',
              opacity: 1,
              duration: 1.1,
              ease: 'power3.out',
              delay: delay / 1000,
              clearProps: 'clipPath',
            },
            0
          )
          .fromTo(
            inner,
            { scale: 1.12 },
            { scale: 1, duration: 1.3, ease: 'power2.out' },
            0
          )
      } else {
        // With a single wrapper child (e.g. a <ul>), stagger that child's items
        const targets = stagger
          ? Array.from(
              el.children.length === 1 && el.firstElementChild
                ? el.firstElementChild.children
                : el.children
            )
          : el
        if (Array.isArray(targets) && targets.length === 0) return

        tween = gsap.from(targets, {
          opacity: 0,
          y: 28,
          duration: 0.9,
          ease: 'power3.out',
          delay: delay / 1000,
          stagger: stagger ?? 0,
          scrollTrigger: trigger,
        })
      }

      // If the trigger's start sits beyond max scroll (element near the page
      // bottom that can never be scrolled past the line), it would stay hidden
      // forever — play it outright instead.
      gsap.delayedCall(0.3, () => {
        const st = tween.scrollTrigger
        if (st && st.progress === 0 && st.start > ScrollTrigger.maxScroll(window)) {
          tween.play(0)
        }
      })
    },
    { scope: ref }
  )

  return (
    <div ref={ref} className={cn(className)}>
      {children}
    </div>
  )
}
