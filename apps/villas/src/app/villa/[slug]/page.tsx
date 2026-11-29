import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { VILLAS } from '@/lib/data/villas'
import { CONTACT_EMAIL, whatsappLink } from '@/lib/site'
import { Container } from '@/components/ui/Container'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { BackLink } from '@/components/ui/BackLink'
import { Reveal } from '@/components/ui/Reveal'
import { SplitReveal } from '@/components/ui/SplitReveal'
import { NEARBY_SPOTS } from '@/lib/data/nearby'
import { Gallery } from '@/components/sections/Gallery'

interface Props {
  params: { slug: string }
}

export function generateStaticParams() {
  return VILLAS.map((villa) => ({ slug: villa.slug }))
}

export function generateMetadata({ params }: Props): Metadata {
  const villa = VILLAS.find((v) => v.slug === params.slug)
  if (!villa) return { title: 'Villa' }

  const title = `${villa.name} — Private Pool Villa in Uluwatu`
  const description = `${villa.tagline}. ${villa.shortDescription} Book direct in Uluwatu, Bali.`

  const ogImage = villa.slug === 'villa-langit' ? '/images/og-langit.jpg' : '/images/og-teduh.jpg'

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `/villa/${villa.slug}`,
      siteName: 'Casa Bombora Villas',
      locale: 'en_US',
      type: 'website',
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: `${villa.name} — private pool villa in Uluwatu, Bali`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage],
    },
    alternates: {
      canonical: `/villa/${villa.slug}`,
    },
  }
}

const houseRules = [
  { term: 'Check-in', detail: 'From 3:00 PM' },
  { term: 'Check-out', detail: 'By 11:00 AM' },
  { term: 'Minimum stay', detail: '2 nights' },
  { term: 'Quiet hours', detail: '10:00 PM – 7:00 AM' },
  { term: 'Overnight guests', detail: 'Registered guests only' },
  { term: 'Smoking', detail: 'Not permitted inside' },
  { term: 'Parties & events', detail: 'Not permitted' },
  { term: 'Pets', detail: 'Not allowed' },
]

const includedServices = [
  'Daily housekeeping',
  'Linen changes twice a week',
  'Pool & garden service twice a week',
  'Complimentary drinking water',
  'Complimentary fast Wi-Fi',
]

const conciergeServices = [
  {
    title: 'Airport transfers & drivers',
    detail:
      'Private airport pickup and drop-off, a full-day chauffeur, or a scooter waiting at the villa.',
  },
  {
    title: 'In-villa massage & spa',
    detail:
      'Therapists come to you: massages by the pool, flower baths, and premium products.',
  },
  {
    title: 'Private chef & floating breakfast',
    detail:
      'Chef-cooked dinners in the villa, breakfast made on site, or our signature floating breakfast.',
  },
  {
    title: 'Villa photoshoots',
    detail:
      'Professional photographers at the villa or a nearby location, from quick sessions to half-day shoots.',
  },
  {
    title: 'Tours & day trips',
    detail:
      'Nusa Penida, Mount Batur sunrise by jeep, Ubud highlights, and the kecak fire dance.',
  },
  {
    title: 'Boat charters & diving',
    detail:
      'Private speedboat charters to Nusa Penida and Lembongan, plus diving and snorkelling trips.',
  },
]

const faq = [
  {
    q: 'Is breakfast included?',
    a: 'Breakfast is not included in the rate, but we can arrange it after you book, including a floating breakfast in the pool. Let us know your preferences a day ahead.',
  },
  {
    q: 'How close is the beach?',
    a: 'The villas are a short drive or scooter ride from the Uluwatu cliff beaches and surf breaks.',
  },
  {
    q: 'Can I book airport pickup?',
    a: 'Yes. Mention it when you message us on WhatsApp and we can arrange a trusted local driver.',
  },
  {
    q: 'Is the Wi-Fi good enough for remote work?',
    a: 'Yes, both villas have fast fibre Wi-Fi and quiet workspaces, popular with remote workers.',
  },
  {
    q: 'How do I get around?',
    a: 'Most guests rent a scooter or use drivers. We can arrange both on arrival. Beaches, gyms, and cafés are all within about 15 minutes.',
  },
  {
    q: 'What else can you arrange?',
    a: 'In-villa massages and spa treatments, a private chef, drivers and airport transfers, photoshoots, day trips and boat charters. Message us on WhatsApp and we will organise it.',
  },
]

export default function VillaPage({ params }: Props) {
  const villa = VILLAS.find((v) => v.slug === params.slug)
  if (!villa) notFound()

  const BASE = 'https://stay.casabombora.com'

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'VacationRental',
    name: villa.name,
    description: villa.description,
    url: `${BASE}/villa/${villa.slug}`,
    image: `${BASE}${villa.image}`,
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Pecatu, Uluwatu',
      addressRegion: 'Bali',
      addressCountry: 'ID',
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: -8.8257,
      longitude: 115.1077,
    },
    checkinTime: '15:00',
    checkoutTime: '11:00',
    numberOfRooms: villa.bedrooms,
    numberOfBathroomsTotal: villa.bathrooms,
    occupancy: {
      '@type': 'QuantitativeValue',
      value: villa.maxGuests,
    },
    amenityFeature: villa.amenities.map((a) => ({
      '@type': 'LocationFeatureSpecification',
      name: a,
      value: true,
    })),
    // V1: no public rates — guests ask on WhatsApp. Add an Offer back when
    // prices are published with the booking engine (V2).
    isPartOf: {
      '@type': 'LodgingBusiness',
      name: 'Casa Bombora Villas',
      url: BASE,
    },
  }

  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  }

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Villas', item: BASE },
      {
        '@type': 'ListItem',
        position: 2,
        name: villa.name,
        item: `${BASE}/villa/${villa.slug}`,
      },
    ],
  }

  return (
    <>
      {[jsonLd, faqLd, breadcrumbLd].map((ld, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }}
        />
      ))}
      <Container size="large" className="pt-28 md:pt-32">
        <div className="mb-8">
          <BackLink href="/" label="Villas" />
        </div>

        <header className="mb-8">
          <p className="mb-1 font-serif text-lion">{villa.location}</p>
          <SplitReveal as="h1" className="mb-2 text-3xl text-gunmetal md:text-4xl">{villa.name}</SplitReveal>
          <p className="font-sans text-lg text-blue-green md:text-xl">{villa.tagline}</p>
        </header>

        <Gallery images={[villa.image, ...villa.galleryImages]} alt={villa.name} />
      </Container>

      <Container size="large" className="pb-24 lg:pb-16">
        <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-10 lg:mt-10 lg:grid-cols-[minmax(0,1fr),380px]">
          <aside className="order-1 h-fit min-w-0 lg:order-2 lg:sticky lg:top-32">
            <div className="rounded-2xl border border-gunmetal/10 bg-white p-5 shadow-lg sm:p-6">
              <p className="mb-1 font-serif text-lion">{villa.location}</p>
              <h2 className="mb-3 text-xl text-gunmetal sm:text-2xl">{villa.name}</h2>

              <div className="mb-5 flex flex-wrap gap-2">
                <Badge>
                  {villa.bedrooms} bedroom{villa.bedrooms === 1 ? '' : 's'}
                </Badge>
                <Badge>
                  {villa.bathrooms} bathroom{villa.bathrooms === 1 ? '' : 's'}
                </Badge>
                <Badge>Up to {villa.maxGuests} guests</Badge>
              </div>

              <Button asChild size="lg" className="w-full rounded-full bg-blue-green text-alabaster transition-transform duration-200 hover:scale-[1.02]">
                <a
                  href={whatsappLink(
                    `Hi Casa Bombora! I'd like to book ${villa.name} in Uluwatu. My dates are: `
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-alabaster"
                >
                  Book via WhatsApp
                </a>
              </Button>

              <a
                href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
                  `Question about ${villa.name}`
                )}`}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-full border border-gunmetal/15 px-5 py-2.5 font-sans text-sm font-medium text-gunmetal transition-colors hover:border-blue-green hover:text-blue-green"
              >
                Questions? Email us
              </a>

              <p className="mt-4 text-center text-xs text-gunmetal/50">
                Best price guaranteed. No hidden fees.
              </p>
            </div>
          </aside>

          <div className="order-2 min-w-0 space-y-8 lg:order-1 lg:col-span-1">
            <Reveal>
              <section>
                <h2 className="mb-4 font-serif text-2xl text-gunmetal">About this villa</h2>
                <p className="mb-0 leading-relaxed text-gunmetal/80">{villa.description}</p>
              </section>
            </Reveal>

            <Reveal>
              <section>
                <h2 className="mb-4 font-serif text-2xl text-gunmetal">Amenities</h2>
                <div className="flex flex-wrap gap-2">
                  {villa.amenities.map((amenity) => (
                    <Badge key={amenity} variant="blue">
                      {amenity}
                    </Badge>
                  ))}
                </div>
              </section>
            </Reveal>

            <Reveal>
              <section>
                <h2 className="mb-4 font-serif text-2xl text-gunmetal">
                  Included with your stay
                </h2>
                <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
                  {includedServices.map((item) => (
                    <li
                      key={item}
                      className="flex items-center gap-3 border-b border-gunmetal/5 py-2 font-sans text-sm text-gunmetal/80"
                    >
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-blue-green" />
                      {item}
                    </li>
                  ))}
                </ul>
              </section>
            </Reveal>

            <Reveal>
              <section>
                <h2 className="mb-4 font-serif text-2xl text-gunmetal">Location</h2>
                <p className="mb-4 text-gunmetal/80">
                  {villa.name} sits on a quiet lane in Pecatu, Uluwatu, a
                  peaceful base about 7 minutes&apos; drive from the famous
                  Uluwatu surf breaks, and ~45 minutes from the airport.
                </p>
                <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
                  {NEARBY_SPOTS.map((spot) => (
                    <li
                      key={spot.name}
                      className="flex items-baseline justify-between gap-3 border-b border-gunmetal/5 py-2 font-sans text-sm"
                    >
                      <span className="text-gunmetal/80">{spot.name}</span>
                      <span className="whitespace-nowrap text-xs text-gunmetal/50">
                        {spot.distance}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 font-sans text-xs text-gunmetal/50">
                  Approximate drive times by scooter or car.
                </p>
              </section>
            </Reveal>

            <Reveal>
              <section>
                <h2 className="mb-2 font-serif text-2xl text-gunmetal">
                  More than a stay
                </h2>
                <p className="mb-4 text-sm text-gunmetal/60">
                  Our team can arrange any of these before you arrive or during
                  your stay. Just ask on WhatsApp.
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {conciergeServices.map((service) => (
                    <div
                      key={service.title}
                      className="rounded-lg border border-gunmetal/10 p-4"
                    >
                      <h3 className="mb-1 font-serif text-base text-gunmetal">
                        {service.title}
                      </h3>
                      <p className="mb-0 font-sans text-sm text-gunmetal/60">
                        {service.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            </Reveal>

            <Reveal>
              <section>
                <h2 className="mb-4 font-serif text-2xl text-gunmetal">House rules</h2>
                <dl className="grid gap-3 sm:grid-cols-2">
                  {houseRules.map((rule) => (
                    <div key={rule.term} className="rounded-lg border border-gunmetal/10 p-4">
                      <dt className="mb-1 text-xs font-medium uppercase tracking-wide text-gunmetal/60">
                        {rule.term}
                      </dt>
                      <dd className="font-serif text-gunmetal">{rule.detail}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            </Reveal>

            <Reveal>
              <section>
                <h2 className="mb-4 font-serif text-2xl text-gunmetal">Questions & answers</h2>
                <div className="space-y-4">
                  {faq.map((item) => (
                    <div key={item.q} className="rounded-lg border border-gunmetal/10 p-4">
                      <h3 className="mb-1 font-serif text-lg text-gunmetal">{item.q}</h3>
                      <p className="mb-0 text-sm text-gunmetal/70">{item.a}</p>
                    </div>
                  ))}
                </div>
              </section>
            </Reveal>
          </div>
        </div>
      </Container>

      {/* Sticky mobile booking bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-gunmetal/10 bg-white/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <div>
            <p className="mb-0 font-serif text-lg leading-tight text-gunmetal">
              {villa.name}
            </p>
            <p className="mb-0 font-sans text-xs text-gunmetal/60">
              {villa.location}
            </p>
          </div>
          <Button
            asChild
            className="rounded-full bg-blue-green px-6 text-alabaster hover:bg-blue-green/90"
          >
            <a
              href={whatsappLink(
                `Hi Casa Bombora! I'd like to book ${villa.name} in Uluwatu. My dates are: `
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-alabaster"
            >
              Book via WhatsApp
            </a>
          </Button>
        </div>
      </div>
    </>
  )
}
