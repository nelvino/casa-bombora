'use client'

import { useRef } from 'react'
import { cn } from '@/lib/utils/cn'
import { gsap, useGSAP, prefersReducedMotion } from '@/lib/gsap'

interface MagneticProps {
  children: React.ReactNode
  className?: string
  /** 0–1, how strongly the element is pulled toward the cursor */
  strength?: number
}

// Wraps a button/link: pulls it gently toward the cursor and springs back
// on leave. Pointer-fine devices only — touch users get the plain element.
export function Magnetic({ children, className, strength = 0.35 }: MagneticProps) {
  const ref = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      const el = ref.current
      if (
        !el ||
        prefersReducedMotion() ||
        !window.matchMedia('(pointer: fine)').matches
      )
        return

      const xTo = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3' })
      const yTo = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3' })

      const onMove = (e: PointerEvent) => {
        const r = el.getBoundingClientRect()
        const relX = e.clientX - (r.left + r.width / 2)
        const relY = e.clientY - (r.top + r.height / 2)
        // Magnetic field extends ~80% beyond the element bounds
        const radius = Math.max(r.width, r.height) * 0.9
        if (Math.hypot(relX, relY) < radius) {
          // Cap total displacement so neighbouring magnets can't collide
          let tx = relX * strength
          let ty = relY * strength
          const m = Math.hypot(tx, ty)
          const cap = Math.max(8, r.height * 0.15)
          if (m > cap) {
            tx = (tx / m) * cap
            ty = (ty / m) * cap
          }
          xTo(tx)
          yTo(ty)
        } else {
          xTo(0)
          yTo(0)
        }
      }
      const onLeave = () => {
        xTo(0)
        yTo(0)
      }

      el.addEventListener('pointermove', onMove)
      el.addEventListener('pointerleave', onLeave)
      return () => {
        el.removeEventListener('pointermove', onMove)
        el.removeEventListener('pointerleave', onLeave)
      }
    },
    { scope: ref }
  )

  return (
    <div ref={ref} className={cn('inline-block', className)}>
      {children}
    </div>
  )
}
