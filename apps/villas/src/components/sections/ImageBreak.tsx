'use client'

import Image from 'next/image'
import { useRef } from 'react'
import { blurFor } from '@/lib/data/image-blur'
import { Reveal } from '@/components/ui/Reveal'
import { gsap, useGSAP, prefersReducedMotion } from '@/lib/gsap'

// Full-bleed editorial break. The image is position:fixed inside a clip-path
// container — a GPU-cheap parallax "window" that also works on iOS, where
// background-attachment:fixed is ignored. GSAP adds a slow scrub drift on top.
export function ImageBreak() {
  const src = '/images/shared/hero-bath.webp'
  const section = useRef<HTMLElement>(null)
  const bg = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      if (prefersReducedMotion()) return
      gsap.fromTo(
        bg.current,
        { scale: 1.02, yPercent: -4 },
        {
          scale: 1.12,
          yPercent: 4,
          ease: 'none',
          scrollTrigger: {
            trigger: section.current,
            start: 'top bottom',
            end: 'bottom top',
            scrub: true,
          },
        }
      )
    },
    { scope: section }
  )

  return (
    <section
      ref={section}
      className="relative flex h-[70vh] items-center justify-center overflow-hidden [clip-path:inset(0)] md:h-[85vh]"
    >
      <div ref={bg} className="fixed inset-0 -z-10">
        <Image
          src={src}
          alt="The outdoor plunge bath lit beside the pool at night"
          fill
          sizes="100vw"
          placeholder="blur"
          blurDataURL={blurFor(src)}
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gunmetal/40" />
      </div>
      <Reveal className="relative z-10 max-w-3xl px-6 text-center">
        <p className="font-serif text-2xl leading-snug text-alabaster md:text-4xl">
          Evenings slow down here. Still water, warm light, and the bamboo
          glowing after dark.
        </p>
      </Reveal>
    </section>
  )
}
