'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import Image from 'next/image'
import useEmblaCarousel from 'embla-carousel-react'
import { blurFor } from '@/lib/data/image-blur'

// Descriptive alt text from the filename: "bedroom-mezzanine.webp" → "bedroom mezzanine"
function labelFor(src: string): string {
  const file = src.split('/').pop() ?? ''
  return file.replace(/\.[a-z0-9]+$/i, '').replace(/-/g, ' ')
}

// Category from the filename stem — used by the filter chips.
function categoryFor(src: string): string {
  const s = src.split('/').pop() ?? ''
  if (/bathroom|vanity/.test(s)) return 'Bathroom'
  if (/bedroom|mezzanine/.test(s)) return 'Bedroom'
  if (/living|kitchen|dining|stairs|breakfast/.test(s)) return 'Living & dining'
  if (/pool|terrace|garden|night-bath|lanterns/.test(s)) return 'Pool & garden'
  if (/facade|dusk|entrance|arches|bamboo|aerial|hero/.test(s)) return 'Exterior'
  return 'Details'
}

const CATEGORY_ORDER = [
  'All',
  'Exterior',
  'Pool & garden',
  'Living & dining',
  'Bedroom',
  'Bathroom',
  'Details',
]

function ChevronLeft({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="m15 18-6-6 6-6" />
    </svg>
  )
}

function ChevronRight({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="m9 18 6-6-6-6" />
    </svg>
  )
}

function XIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  )
}

interface GalleryProps {
  images: string[]
  alt: string
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

export function Gallery({ images, alt }: GalleryProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [tourOpen, setTourOpen] = useState(false)
  const [tourLeaving, setTourLeaving] = useState(false)
  const [lbLeaving, setLbLeaving] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const [category, setCategory] = useState('All')

  // Mobile hero carousel — Embla drag physics
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: false })
  const [heroIndex, setHeroIndex] = useState(0)
  const clickOrigin = useRef<{ x: number; y: number } | null>(null)

  // Pinch-zoom / pan state for the lightbox
  const [scale, setScale] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [gesturing, setGesturing] = useState(false)
  const zoomedRef = useRef(false)
  const gesture = useRef({
    mode: 'idle' as 'idle' | 'pan' | 'pinch',
    dist0: 0, scale0: 1, midX0: 0, midY0: 0, panX0: 0, panY0: 0, moved: false,
  })

  // Lightbox carousel — Embla gives real slide transitions, flick + wrap.
  // watchDrag is re-evaluated per pointerdown: disabled while zoomed or while
  // a two-finger pinch is in progress.
  const [lbRef, lbApi] = useEmblaCarousel({
    loop: true,
    duration: 26,
    watchDrag: () => !zoomedRef.current && gesture.current.mode !== 'pinch',
  })

  useEffect(() => {
    zoomedRef.current = scale > 1
  }, [scale])

  useEffect(() => {
    if (!emblaApi) return
    const onSelect = () => setHeroIndex(emblaApi.selectedScrollSnap())
    emblaApi.on('select', onSelect)
    onSelect()
    return () => { emblaApi.off('select', onSelect) }
  }, [emblaApi])

  const resetZoom = useCallback(() => {
    setScale(1)
    setPan({ x: 0, y: 0 })
  }, [])

  // Keep lightbox index + zoom in sync with the Embla slide
  const thumbsRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!lbApi || !isOpen) return
    const onSelect = () => {
      const i = lbApi.selectedScrollSnap()
      setActiveIndex(i)
      resetZoom()
      gesture.current.mode = 'idle'
      thumbsRef.current?.children[i]?.scrollIntoView({
        inline: 'center',
        block: 'nearest',
        behavior: 'smooth',
      })
    }
    lbApi.on('select', onSelect)
    onSelect()
    return () => { lbApi.off('select', onSelect) }
  }, [lbApi, isOpen, resetZoom])

  const open = (index: number) => {
    setActiveIndex(index)
    resetZoom()
    setIsOpen(true)
    // Jump instantly to the tapped photo once the carousel mounts
    requestAnimationFrame(() => lbApi?.scrollTo(index, true))
  }

  const close = () => {
    setLbLeaving(true)
    setTimeout(() => {
      setIsOpen(false)
      setLbLeaving(false)
      resetZoom()
    }, 180)
  }

  const closeTour = () => {
    setTourLeaving(true)
    setTimeout(() => {
      setTourOpen(false)
      setTourLeaving(false)
    }, 180)
  }

  const prev = useCallback(() => lbApi?.scrollPrev(), [lbApi])
  const next = useCallback(() => lbApi?.scrollNext(), [lbApi])

  const toggleZoom = () => {
    if (gesture.current.moved) return
    if (scale > 1) resetZoom()
    else setScale(2)
  }

  // ---- touch gestures: pinch zoom + pan while zoomed ----

  const touchDist = (t: React.TouchList) =>
    Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)
  const touchMidX = (t: React.TouchList) => (t[0].clientX + t[1].clientX) / 2
  const touchMidY = (t: React.TouchList) => (t[0].clientY + t[1].clientY) / 2

  const onTouchStart = (e: React.TouchEvent) => {
    const g = gesture.current
    g.moved = false
    setGesturing(true)
    if (e.touches.length === 2) {
      g.mode = 'pinch'
      g.dist0 = touchDist(e.touches)
      g.scale0 = scale
      g.midX0 = touchMidX(e.touches)
      g.midY0 = touchMidY(e.touches)
      g.panX0 = pan.x
      g.panY0 = pan.y
    } else if (e.touches.length === 1 && scale > 1) {
      g.mode = 'pan'
      g.midX0 = e.touches[0].clientX
      g.midY0 = e.touches[0].clientY
      g.panX0 = pan.x
      g.panY0 = pan.y
    }
  }

  const onTouchMove = (e: React.TouchEvent) => {
    const g = gesture.current
    if (g.mode === 'pinch' && e.touches.length === 2) {
      const nextScale = clamp((g.scale0 * touchDist(e.touches)) / g.dist0, 1, 4)
      setScale(nextScale)
      setPan({
        x: g.panX0 + touchMidX(e.touches) - g.midX0,
        y: g.panY0 + touchMidY(e.touches) - g.midY0,
      })
      g.moved = true
    } else if (g.mode === 'pan' && e.touches.length === 1) {
      setPan({
        x: g.panX0 + e.touches[0].clientX - g.midX0,
        y: g.panY0 + e.touches[0].clientY - g.midY0,
      })
      g.moved = true
    }
  }

  const onTouchEnd = () => {
    const g = gesture.current
    if (g.mode === 'pinch' && scale <= 1.05) resetZoom()
    g.mode = 'idle'
    setGesturing(false)
  }

  // Lock scroll while the photo tour is open; Escape closes it
  useEffect(() => {
    if (!tourOpen) return
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isOpen) closeTour()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [tourOpen, isOpen])

  useEffect(() => {
    if (!isOpen) return

    document.body.style.overflow = 'hidden'

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      if (e.key === 'ArrowLeft') prev()
      if (e.key === 'ArrowRight') next()
    }

    window.addEventListener('keydown', handleKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', handleKey)
    }
  }, [isOpen, prev, next])

  if (images.length === 0) return null

  const categories = CATEGORY_ORDER.filter(
    (c) => c === 'All' || images.some((src) => categoryFor(src) === c)
  )
  const filtered =
    category === 'All' ? images : images.filter((s) => categoryFor(s) === category)
  const mosaic = images.slice(0, 5)

  return (
    <>
      {/* Desktop: Airbnb-style full-width mosaic (1 lead + 4 tiles) */}
      <div className="relative hidden gap-2 overflow-hidden rounded-2xl lg:grid lg:grid-cols-4 lg:grid-rows-2 lg:aspect-[2.4/1]">
        {mosaic.map((src, i) => (
          <button
            key={src}
            onClick={() => open(i)}
            className={`group relative overflow-hidden bg-gunmetal/5 ${
              i === 0 ? 'col-span-2 row-span-2' : ''
            }`}
            aria-label={`Open gallery at photo ${i + 1}`}
          >
            <Image
              src={src}
              alt={`${alt} — ${labelFor(src)}`}
              fill
              priority={i === 0}
              placeholder="blur"
              blurDataURL={blurFor(src)}
              className="object-cover transition-transform duration-700 group-hover:scale-105"
              sizes={i === 0 ? '50vw' : '25vw'}
            />
            <div className="absolute inset-0 bg-gunmetal/0 transition-colors group-hover:bg-gunmetal/10" />
          </button>
        ))}
        {images.length > mosaic.length && (
          <button
            onClick={() => setTourOpen(true)}
            className="absolute bottom-3 right-3 rounded-full bg-white/95 px-3.5 py-1.5 font-sans text-xs font-medium text-gunmetal shadow transition-colors hover:bg-white"
          >
            All photos
          </button>
        )}
      </div>

      {/* Mobile/tablet: swipeable Embla carousel */}
      <div className="group/hero relative lg:hidden">
        <div ref={emblaRef} className="overflow-hidden rounded-2xl">
          <div
            className="flex"
            onPointerDownCapture={(e) => {
              clickOrigin.current = { x: e.clientX, y: e.clientY }
            }}
          >
            {images.map((src, i) => (
              <button
                key={src}
                onClick={(e) => {
                  const o = clickOrigin.current
                  if (
                    o &&
                    (e.clientX !== 0 || e.clientY !== 0) &&
                    Math.hypot(e.clientX - o.x, e.clientY - o.y) > 8
                  ) {
                    return
                  }
                  open(i)
                }}
                className="group relative aspect-[16/10] min-w-0 flex-[0_0_100%] overflow-hidden bg-gunmetal/5"
                aria-label={`Open gallery at photo ${i + 1}`}
              >
                <Image
                  src={src}
                  alt={`${alt} — ${labelFor(src)}`}
                  fill
                  priority={i === 0}
                  placeholder="blur"
                  blurDataURL={blurFor(src)}
                  className="object-cover"
                  sizes="100vw"
                  draggable={false}
                />
              </button>
            ))}
          </div>
        </div>

        {images.length > 1 && (
          <span className="absolute bottom-4 right-4 rounded-full bg-gunmetal/60 px-3 py-1.5 text-xs font-medium text-alabaster backdrop-blur-sm">
            {heroIndex + 1} / {images.length}
          </span>
        )}
      </div>

      {/* "See all photos" — mobile-only; desktop uses the "All photos" mosaic tile */}
      <button
        onClick={() => setTourOpen(true)}
        className="mt-4 rounded-full border border-gunmetal/15 px-4 py-2 font-sans text-sm font-medium text-gunmetal transition-colors hover:border-blue-green hover:text-blue-green md:hidden"
      >
        See all {images.length} photos
      </button>

      {/* Photo tour overlay — category filter + full grid, sits under the lightbox */}
      {tourOpen && (
        <div
          className={`fixed inset-0 z-[90] overflow-y-auto bg-alabaster ${tourLeaving ? 'overlay-exit' : 'overlay-enter'}`}
          role="dialog"
          aria-modal="true"
          aria-label="All photos"
        >
          <div className="sticky top-0 z-10 border-b border-gunmetal/10 bg-alabaster/95 backdrop-blur-sm">
            <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 md:gap-4">
              <p className="shrink-0 translate-y-[7px] self-center font-serif text-lg leading-none text-gunmetal">
                All photos
              </p>
              <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-2 overflow-x-auto">
                {categories.map((c) => (
                  <button
                    key={c}
                    onClick={(e) => {
                      setCategory(c)
                      e.currentTarget.scrollIntoView({
                        inline: 'center',
                        block: 'nearest',
                        behavior: 'smooth',
                      })
                    }}
                    className={`shrink-0 rounded-full border px-3.5 py-1 font-sans text-xs transition-colors md:px-4 md:py-1.5 md:text-sm ${
                      category === c
                        ? 'border-gunmetal bg-gunmetal text-alabaster'
                        : 'border-gunmetal/15 text-gunmetal/70 hover:border-gunmetal/40 hover:text-gunmetal'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <button
                onClick={closeTour}
                className="shrink-0 rounded-full bg-gunmetal/5 p-2 text-gunmetal transition-colors hover:bg-gunmetal/10"
                aria-label="Close photo tour"
              >
                <XIcon className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className={`mx-auto grid max-w-6xl grid-cols-2 gap-2 px-4 py-4 md:grid-cols-3 lg:grid-cols-4 ${tourLeaving ? '' : 'overlay-rise'}`}>
            {filtered.map((src) => {
              const i = images.indexOf(src)
              return (
                <button
                  key={src}
                  onClick={() => open(i)}
                  className="group relative aspect-[4/3] overflow-hidden rounded-xl bg-gunmetal/5"
                  aria-label={`View ${alt} — ${labelFor(src)}`}
                >
                  <Image
                    src={src}
                    alt={`${alt} — ${labelFor(src)}`}
                    fill
                    placeholder="blur"
                    blurDataURL={blurFor(src)}
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                    sizes="(max-width: 768px) 50vw, 25vw"
                  />
                  <div className="absolute inset-0 bg-gunmetal/0 transition-colors group-hover:bg-gunmetal/10" />
                </button>
              )
            })}
          </div>
        </div>
      )}

      {isOpen && (
        <div
          onClick={close}
          className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-gunmetal/95 backdrop-blur-sm ${lbLeaving ? 'overlay-exit' : 'overlay-enter'}`}
          role="dialog"
          aria-modal="true"
          aria-label="Image gallery"
        >
          <button
            onClick={close}
            className="absolute right-4 top-4 z-10 rounded-full bg-white/10 p-2 text-alabaster transition-colors hover:bg-white/20"
            aria-label="Close gallery"
          >
            <XIcon className="h-6 w-6" />
          </button>

          {images.length > 1 && (
            <>
              <button
                onClick={(e) => { e.stopPropagation(); prev() }}
                className="absolute left-4 top-1/2 z-10 hidden -translate-y-1/2 rounded-full bg-white/10 p-2 text-alabaster transition-colors hover:bg-white/20 sm:block"
                aria-label="Previous image"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>

              <button
                onClick={(e) => { e.stopPropagation(); next() }}
                className="absolute right-4 top-1/2 z-10 hidden -translate-y-1/2 rounded-full bg-white/10 p-2 text-alabaster transition-colors hover:bg-white/20 sm:block"
                aria-label="Next image"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            </>
          )}

          {/* Embla-powered lightbox track — real transitions, flick, wrap */}
          <div
            ref={lbRef}
            className={`h-[68vh] w-full max-w-6xl overflow-hidden sm:h-[74vh] ${lbLeaving ? '' : 'overlay-rise'}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex h-full">
              {images.map((src, i) => (
                <div key={src} className="relative h-full min-w-0 flex-[0_0_100%]">
                  <div
                    onClick={toggleZoom}
                    onTouchStart={i === activeIndex ? onTouchStart : undefined}
                    onTouchMove={i === activeIndex ? onTouchMove : undefined}
                    onTouchEnd={i === activeIndex ? onTouchEnd : undefined}
                    onTouchCancel={i === activeIndex ? onTouchEnd : undefined}
                    className={`absolute inset-0 px-4 ${scale > 1 ? 'cursor-zoom-out' : 'cursor-zoom-in'}`}
                    style={{ touchAction: 'none' }}
                  >
                    <div
                      className={`relative h-full w-full ${
                        i === activeIndex && !gesturing ? 'transition-transform duration-200' : ''
                      }`}
                      style={
                        i === activeIndex
                          ? { transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})` }
                          : undefined
                      }
                    >
                      <Image
                        src={src}
                        alt={`${alt} — ${labelFor(src)}`}
                        fill
                        className="object-contain"
                        sizes="(max-width: 1280px) 100vw, 80vw"
                        draggable={false}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Filmstrip — synced with the carousel */}
          <div
            ref={thumbsRef}
            className="no-scrollbar mt-3 flex w-full max-w-6xl gap-1.5 overflow-x-auto px-4"
            onClick={(e) => e.stopPropagation()}
          >
            {images.map((src, i) => (
              <button
                key={src}
                onClick={() => lbApi?.scrollTo(i)}
                className={`relative aspect-[3/2] h-14 shrink-0 overflow-hidden rounded-md transition-opacity sm:h-[4.5rem] ${
                  i === activeIndex ? 'ring-2 ring-alabaster' : 'opacity-45 hover:opacity-80'
                }`}
                aria-label={`Go to photo ${i + 1} — ${labelFor(src)}`}
              >
                <Image
                  src={src}
                  alt=""
                  fill
                  className="object-cover"
                  sizes="110px"
                  draggable={false}
                />
              </button>
            ))}
          </div>

          <span className="absolute bottom-[5.5rem] left-1/2 -translate-x-1/2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-alabaster backdrop-blur-sm sm:bottom-[6rem]">
            {activeIndex + 1} / {images.length}
          </span>
        </div>
      )}
    </>
  )
}
