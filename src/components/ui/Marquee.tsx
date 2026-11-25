'use client'

import { useRef } from 'react'
import { ReactNode } from 'react'
import { gsap, ScrollTrigger, useGSAP, prefersReducedMotion } from '@/lib/gsap'

interface MarqueeProps {
  children: ReactNode
  duration?: number
  className?: string
}

// Infinite marquee that accelerates with scroll velocity and reverses when
// the page scrolls back up.
export function Marquee({ children, duration = 25, className = '' }: MarqueeProps) {
  const wrap = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      if (prefersReducedMotion() || !track.current || !wrap.current) return

      const loop = gsap.to(track.current, {
        xPercent: -50,
        ease: 'none',
        duration,
        repeat: -1,
      })

      const skewTo = gsap.quickTo(track.current, 'skewX', {
        duration: 0.4,
        ease: 'power2.out',
      })

      const trigger = ScrollTrigger.create({
        trigger: wrap.current,
        start: 'top bottom',
        end: 'bottom top',
        onToggle: (self) => loop.paused(!self.isActive),
        onUpdate(self) {
          const boost = gsap.utils.clamp(-4, 4, self.getVelocity() / 300)
          const baseline = self.direction < 0 ? -1 : 1
          skewTo(gsap.utils.clamp(-10, 10, self.getVelocity() / 180))
          gsap.to(loop, {
            timeScale: Math.abs(boost) < 0.05 ? baseline : boost,
            duration: 0.4,
            ease: 'power1.out',
            overwrite: true,
          })
          // Settle back to drift speed once scrolling stops — the last event
          // rarely reports velocity 0, so the loop would otherwise stay frozen
          gsap.to(loop, {
            timeScale: baseline,
            duration: 0.6,
            delay: 0.4,
            ease: 'power1.out',
            overwrite: 'auto',
          })
          gsap.to(track.current, {
            skewX: 0,
            duration: 0.7,
            delay: 0.3,
            ease: 'power2.out',
            overwrite: 'auto',
          })
        },
      })
      loop.paused(!trigger.isActive)
    },
    { scope: wrap, dependencies: [duration] }
  )

  // Same DOM for SSR and reduced-motion — only the animation is skipped
  return (
    <div ref={wrap} className={`overflow-hidden ${className}`}>
      {/* pr-8 makes the track exactly 2 copies wide incl. the seam gap, so the
          xPercent -50 loop wraps seamlessly */}
      <div ref={track} className="flex w-max items-center gap-8 pr-8 will-change-transform">
        {children}
        <div aria-hidden="true" className="contents">
          {children}
        </div>
      </div>
    </div>
  )
}
