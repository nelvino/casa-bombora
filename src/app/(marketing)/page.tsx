import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Hero } from "@/components/sections/Hero";
import { Introduction } from "@/components/sections/Introduction";
import { Services } from "@/components/sections/Services";
import { Process } from "@/components/sections/Process";
import { Projects } from "@/components/sections/Projects";
// import { Testimonials } from "@/components/sections/Testimonials";
import { Contact } from "@/components/sections/Contact";
import { CTA } from "@/components/sections/CTA";
import { FAQ } from "@/components/sections/FAQ";
import { Portfolio } from "@/components/sections/Portfolio";
import { Marquee } from "@/components/ui/Marquee";

export default function Home() {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <section className="relative overflow-hidden py-10 md:py-14 bg-gunmetal text-alabaster border-y border-white/5">
          <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-gunmetal to-transparent" />
          <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-gunmetal to-transparent" />
          <Marquee duration={50}>
            <div className="flex shrink-0 items-center gap-12 px-6 md:gap-16">
              {['Invest', 'Design', 'Build', 'Manage', 'Uluwatu', 'Bali'].map((item) => (
                <span key={item} className="flex items-center gap-12 md:gap-16">
                  <span
                    className={`whitespace-nowrap font-serif text-4xl leading-none text-alabaster/90 md:text-6xl ${
                      item === 'Uluwatu' || item === 'Bali' ? 'italic' : ''
                    }`}
                  >
                    {item}
                  </span>
                  <span aria-hidden="true" className="h-8 w-px self-center bg-alabaster/20 md:h-10" />
                </span>
              ))}
            </div>
          </Marquee>
        </section>
        <Introduction />
        <Services />
        <Process />
        <Projects />
        <Portfolio />
        <FAQ />
        {/* <Testimonials /> */}
        <Contact />
        <CTA />
      </main>
      <Footer />
    </>
  );
}
