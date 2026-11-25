'use client'

import { useRef } from 'react'
import { cn } from '@/lib/utils/cn'
import { gsap, SplitText, useGSAP, prefersReducedMotion } from '@/lib/gsap'

type Tag = 'h1' | 'h2' | 'h3' | 'p' | 'span'

interface SplitRevealProps {
  children: React.ReactNode
  as?: Tag
  className?: string
  /** Extra delay in ms before the letters start rising */
  delay?: number
  /** chars = per-letter cascade; words = masked word rise */
  type?: 'chars' | 'words'
}

// Per-letter masked rise on scroll into view. Falls back to plain static
// text without JS or under reduced motion.
export function SplitReveal({
  children,
  as: Tag = 'h2',
  className,
  delay = 0,
  type = 'chars',
}: SplitRevealProps) {
  const ref = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      const el = ref.current
      if (!el || prefersReducedMotion()) return

      const split = new SplitText(el, {
        type: type === 'chars' ? 'chars' : 'words',
        mask: type === 'chars' ? 'chars' : 'words',
        aria: 'none',
      })

      gsap.from(split[type === 'chars' ? 'chars' : 'words'], {
        yPercent: 115,
        duration: 0.8,
        ease: 'power4.out',
        stagger: type === 'chars' ? 0.022 : 0.06,
        delay: delay / 1000,
        scrollTrigger: { trigger: el, start: 'top 88%', once: true },
        // Masks stay overflow:hidden while chars rest at yPercent 0 and can
        // crop descenders (y, g, p). The reveal plays once — revert to clean
        // DOM when it finishes so nothing is clipped afterwards.
        onComplete: () => split.revert(),
      })

      return () => split.revert()
    },
    { scope: ref }
  )

  const Comp = Tag as 'h2'
  return (
    <Comp ref={ref as React.Ref<HTMLHeadingElement>} className={cn(className)}>
      {children}
    </Comp>
  )
}
