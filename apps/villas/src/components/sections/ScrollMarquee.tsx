'use client'

import { useRef } from 'react'
import { gsap, ScrollTrigger, useGSAP, prefersReducedMotion } from '@/lib/gsap'

const WORDS = [
  'Uluwatu',
  'Surf',
  'Temple',
  'Sunsets',
  'Jungle',
  'Ocean',
  'Bali',
]

// Ghost-type marquee that reacts to scroll: it speeds up with the page and
// reverses when you scroll back up. Purely decorative, so aria-hidden.
export function ScrollMarquee() {
  const section = useRef<HTMLElement>(null)
  const track = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      if (prefersReducedMotion() || !track.current) return

      const loop = gsap.to(track.current, {
        xPercent: -50,
        ease: 'none',
        duration: 40,
        repeat: -1,
      })

      const skewTo = gsap.quickTo(track.current, 'skewX', {
        duration: 0.4,
        ease: 'power2.out',
      })

      const trigger = ScrollTrigger.create({
        trigger: section.current,
        start: 'top bottom',
        end: 'bottom top',
        onToggle: (self) => loop.paused(!self.isActive),
        onUpdate(self) {
          const boost = gsap.utils.clamp(-4, 4, self.getVelocity() / 300)
          const baseline = self.direction < 0 ? -1 : 1
          // Velocity skews the type — the signature GSAP "smear" feel
          skewTo(gsap.utils.clamp(-10, 10, self.getVelocity() / 180))
          gsap.to(loop, {
            timeScale: Math.abs(boost) < 0.05 ? baseline : boost,
            duration: 0.4,
            ease: 'power1.out',
            overwrite: true,
          })
          // Always settle back to drift speed — the last scroll event rarely
          // reports velocity 0, so without this the loop stays frozen/boosted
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
    { scope: section }
  )

  return (
    <section
      ref={section}
      aria-hidden="true"
      className="overflow-hidden py-10 md:py-14"
    >
      <div
        ref={track}
        className="flex w-max items-baseline whitespace-nowrap will-change-transform"
      >
        {[0, 1].map((copy) => (
          <div key={copy} className="flex items-baseline">
            {WORDS.map((word) => (
              <span
                key={word}
                className="mx-5 font-serif text-6xl leading-none text-gunmetal/[0.08] md:mx-8 md:text-8xl"
              >
                {word}
              </span>
            ))}
          </div>
        ))}
      </div>
    </section>
  )
}
