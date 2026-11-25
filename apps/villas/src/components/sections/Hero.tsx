'use client'

import Link from 'next/link'
import { useRef } from 'react'
import { Container } from '@/components/ui/Container'
import { Button } from '@/components/ui/Button'
import { Magnetic } from '@/components/ui/Magnetic'
import { LogoMark } from '@/components/ui/LogoMark'
import { HeroSlideshow } from '@/components/sections/HeroSlideshow'
import { whatsappLink } from '@/lib/site'
import { gsap, useGSAP, prefersReducedMotion } from '@/lib/gsap'

const HEADLINE = 'Private villas in Uluwatu, Bali'

function ChevronDown({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

export function Hero() {
  const section = useRef<HTMLElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const bg = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      if (prefersReducedMotion()) return

      const intro = gsap.timeline({ defaults: { ease: 'power3.out' } })
      intro
        .from('[data-hero="badge"]', { opacity: 0, y: 16, duration: 0.7 }, 0.1)
        .from(
          '[data-hero-word]',
          {
            yPercent: 110,
            duration: 1,
            ease: 'power4.out',
            stagger: 0.07,
          },
          0.25
        )
        .from(
          '[data-hero="copy"]',
          { opacity: 0, y: 22, duration: 0.8 },
          0.85
        )
        .from(
          '[data-hero="cta"]',
          { opacity: 0, y: 18, duration: 0.7 },
          1.05
        )
        .from(
          '[data-hero="scroll"]',
          { opacity: 0, duration: 0.8 },
          1.3
        )

      // Content drifts up and fades as the hero scrolls away
      gsap.to(content.current, {
        yPercent: -18,
        opacity: 0,
        ease: 'none',
        scrollTrigger: {
          trigger: section.current,
          start: 'top top',
          end: 'bottom 35%',
          scrub: true,
        },
      })

      // Background drifts slower — parallax depth between image and copy
      gsap.to(bg.current, {
        yPercent: 12,
        scale: 1.06,
        ease: 'none',
        scrollTrigger: {
          trigger: section.current,
          start: 'top top',
          end: 'bottom top',
          scrub: true,
        },
      })
    },
    { scope: section }
  )

  return (
    <section
      ref={section}
      className="relative flex min-h-screen items-center overflow-hidden text-alabaster"
    >
      <div ref={bg} className="absolute inset-0">
        <HeroSlideshow />
      </div>

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-gunmetal/90 via-gunmetal/55 to-gunmetal/20" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-gunmetal/70 via-transparent to-gunmetal/20" />

      <Container size="large" className="relative z-10 w-full pt-28 md:pt-32">
        <div ref={content} className="max-w-2xl">
          <p
            data-hero="badge"
            className="mb-6 inline-flex items-center gap-2 rounded-full border border-alabaster/20 bg-alabaster/10 px-4 py-1.5 font-sans text-sm uppercase tracking-widest text-alabaster/90"
          >
            <LogoMark className="h-3.5 w-auto text-blue-green" />
            Casa Bombora
          </p>

          <h1
            aria-label={HEADLINE}
            className="mb-6 text-4xl leading-[1.1] text-alabaster drop-shadow-sm md:text-5xl lg:text-7xl"
          >
            {HEADLINE.split(' ').map((word, i) => (
              <span
                key={i}
                aria-hidden="true"
                className="inline-block overflow-hidden pb-[0.08em] align-bottom"
              >
                <span data-hero-word className="inline-block will-change-transform">
                  {word}
                  {i < HEADLINE.split(' ').length - 1 ? '\u00a0' : ''}
                </span>
              </span>
            ))}
          </h1>

          <p
            data-hero="copy"
            className="mb-10 max-w-xl text-lg leading-relaxed text-alabaster/90 drop-shadow-sm md:text-xl"
          >
            Minimal, design-forward stays on a quiet lane in Uluwatu, minutes
            from the Bukit&apos;s famous surf breaks and clifftop sunsets. Two
            boutique villas, each with a private pool.
          </p>

          <div data-hero="cta" className="flex flex-wrap items-center gap-6">
            <Magnetic>
              <Button
                size="lg"
                asChild
                className="rounded-full bg-blue-green px-8 py-4 text-alabaster shadow-lg transition-all duration-200 hover:scale-105 hover:bg-blue-green/90"
              >
                <a
                  href={whatsappLink(
                    'Hi Casa Bombora! I\'d like to book a villa in Uluwatu. My dates are: '
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-alabaster"
                >
                  Book via WhatsApp
                </a>
              </Button>
            </Magnetic>
            <Magnetic>
              <Button
                variant="outline"
                size="lg"
                asChild
                className="rounded-full border-alabaster/40 bg-alabaster/10 px-8 py-4 text-alabaster shadow-sm backdrop-blur-sm transition-all duration-200 hover:scale-105 hover:bg-alabaster hover:text-gunmetal"
              >
                <Link href="#villas">Explore villas</Link>
              </Button>
            </Magnetic>
          </div>
        </div>
      </Container>

      <Link
        href="#villas"
        aria-label="Scroll to villas"
        data-hero="scroll"
        className="absolute bottom-6 left-1/2 z-10 -translate-x-1/2 rounded-full p-2 text-alabaster/70 transition-colors hover:text-alabaster"
      >
        <ChevronDown className="h-7 w-7 motion-safe:animate-bounce" />
      </Link>
    </section>
  )
}
