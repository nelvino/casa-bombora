'use client'

import Image from 'next/image'
import { useRef } from 'react'
import { Container } from '@/components/ui/Container'
import { Reveal } from '@/components/ui/Reveal'
import { blurFor } from '@/lib/data/image-blur'
import { gsap, useGSAP, prefersReducedMotion } from '@/lib/gsap'

const STEPS = [
  {
    src: '/images/shared/process-sketch.webp',
    label: 'The sketch',
    caption: 'Every villa begins on paper: the arch, the pool, the light.',
  },
  {
    src: '/images/shared/process-render.webp',
    label: 'The render',
    caption: 'Designed in-house down to the last hinge and pendant.',
  },
  {
    src: '/images/shared/process-built.webp',
    label: 'The build',
    caption: 'Built and finished by our own team in Uluwatu.',
  },
]

export function Story() {
  const stageWrap = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      if (prefersReducedMotion() || !stageWrap.current) return

      const steps = stageWrap.current.querySelectorAll<HTMLElement>('[data-step]')
      const labels = stageWrap.current.querySelectorAll<HTMLElement>('[data-step-label]')
      if (steps.length !== STEPS.length) return

      // Hidden steps start invisible; visible one fades first
      gsap.set(steps[1], { opacity: 0 })
      gsap.set(steps[2], { opacity: 0 })
      gsap.set(labels, { opacity: 0.35 })
      gsap.set(labels[0], { opacity: 1 })

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: stageWrap.current,
          start: 'top 15%',
          end: '+=1600',
          pin: true,
          scrub: 0.6,
        },
      })

      // sketch → render → built crossfades with label spotlight
      tl.to(steps[0], { opacity: 0, scale: 1.04, duration: 0.5, ease: 'none' }, 0.4)
        .fromTo(
          steps[1],
          { opacity: 0, scale: 1.06 },
          { opacity: 1, scale: 1, duration: 0.5, ease: 'none' },
          0.4
        )
        .to(labels[0], { opacity: 0.35, duration: 0.3 }, 0.4)
        .to(labels[1], { opacity: 1, duration: 0.3 }, 0.4)
        .to(steps[1], { opacity: 0, scale: 1.04, duration: 0.5, ease: 'none' }, 1.0)
        .fromTo(
          steps[2],
          { opacity: 0, scale: 1.06 },
          { opacity: 1, scale: 1, duration: 0.5, ease: 'none' },
          1.0
        )
        .to(labels[1], { opacity: 0.35, duration: 0.3 }, 1.0)
        .to(labels[2], { opacity: 1, duration: 0.3 }, 1.0)
    },
    { scope: stageWrap }
  )

  return (
    <section className="bg-alabaster py-20 md:py-28">
      <Container>
        <div className="grid items-end gap-10 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <Reveal>
            <p className="mb-3 font-sans text-sm uppercase tracking-widest text-blue-green">
              Our story
            </p>
            <h2 className="mb-5 text-gunmetal">
              Designed, built and cared for by us
            </h2>
            <p className="max-w-xl text-gunmetal/70">
              Casa Bombora is a small design-and-build studio in Uluwatu. We
              found the land, drew these villas line by line, and built them
              with our own team, and we&apos;re still the ones who look after
              them. When you stay here, you&apos;re a guest of the people who
              made the place.
            </p>
          </Reveal>
          <Reveal delay={150} className="md:pb-2">
            <p className="font-serif text-lg italic leading-relaxed text-lion md:text-xl">
              From first sketch to the keys in your hand, nothing was left to
              chance.
            </p>
          </Reveal>
        </div>

        {/* Scroll-driven sketch → render → built sequence. Reduced motion and
            no-JS fall back to a static three-up grid via motion-reduce styles. */}
        <div ref={stageWrap} className="mt-12 md:mt-16">
          <div className="relative grid gap-6 motion-reduce:grid-cols-1 sm:motion-reduce:grid-cols-3 motion-safe:block motion-safe:mx-auto motion-safe:aspect-[4/3] motion-safe:max-w-4xl">
            {STEPS.map((step, i) => (
              <figure
                key={step.src}
                data-step={i}
                className={`motion-reduce:relative motion-reduce:aspect-[4/3] ${
                  i === 0 ? 'opacity-100' : 'opacity-0'
                } motion-reduce:opacity-100 motion-safe:absolute motion-safe:inset-0`}
              >
                <div className="absolute inset-0 overflow-hidden rounded-2xl bg-gunmetal/5">
                  <Image
                    src={step.src}
                    alt={step.caption}
                    fill
                    sizes="(max-width: 640px) 100vw, 66vw"
                    placeholder="blur"
                    blurDataURL={blurFor(step.src)}
                    className="object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-gunmetal/80 via-gunmetal/30 to-transparent p-5 pt-14 md:p-6">
                    <p className="max-w-md text-sm text-alabaster/90">
                      {step.caption}
                    </p>
                  </div>
                </div>
              </figure>
            ))}
          </div>

          <div className="mt-6 flex justify-center gap-8 md:gap-12">
            {STEPS.map((step, i) => (
              <span
                key={step.label}
                data-step-label={i}
                className="font-sans text-xs uppercase tracking-widest text-gunmetal md:text-sm"
              >
                {String(i + 1).padStart(2, '0')} · {step.label}
              </span>
            ))}
          </div>
        </div>
      </Container>
    </section>
  )
}
