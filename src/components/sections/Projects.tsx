"use client";

import { Container } from "@/components/ui/Container";
import { Button } from "@/components/ui/Button";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import { SplitReveal } from "@/components/ui/SplitReveal";
import { gsap, useGSAP, prefersReducedMotion } from "@/lib/gsap";
import villa1Level from "@/images/villa-1-level.jpeg";
import villa2Levels from "@/images/villa-2.webp";
import villaMezzanine from "@/images/villaImages/mezzanine/renders/front-facade.w1280.webp";

const projects = [
  {
    title: "1 Level Villa",
    description: "Thoughtfully designed 1‑story, 1‑bedroom villa with a cosy indoor–outdoor flow. A private backyard pool with a sunbed creates a calm retreat for lazy afternoons and evening dips.",
    imageSrc: villa1Level,
    roi: "19-25% annual ROI",
    location: "Petjatu, Uluwatu",
  },
  {
    title: "Mezzanine Villa",
    description: "Compact mezzanine concept: bedroom upstairs for privacy; open living room and kitchen downstairs for relaxed entertaining. Lush greenery frames a backyard pool with sunbed and an outdoor bath for spa‑like evenings.",
    imageSrc: villaMezzanine,
    roi: "22-29% annual ROI",
    location: "Petjatu, Uluwatu",
  },
  {
    title: "2 Levels Villa",
    description: "Elegant 2‑story, 2‑bedroom layout—one bedroom on each level. An upper‑level terrace features a soaking bath; below, a beautiful backyard pool with sunbed and outdoor shower completes the resort vibe.",
    imageSrc: villa2Levels,
    roi: "25-35% annual ROI",
    location: "Petjatu, Uluwatu",
  },
];

export function Projects() {
  const slugs = ["/villas/one-level", "/villas/mezzanine", "/villas/two-levels"];
  const shouldReduce = useReducedMotion();
  const section = useRef<HTMLElement>(null);

  // Images drift inside their frames as the section scrolls by. The parallax
  // runs on a wrapper (oversized + transformed, fully composited) so the hover
  // zoom on the <Image> itself keeps working.
  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const wraps = section.current?.querySelectorAll<HTMLElement>('[data-parallax-wrap]') ?? [];
      wraps.forEach((wrap) => {
        gsap.fromTo(
          wrap,
          { scale: 1.15, yPercent: -5 },
          {
            yPercent: 5,
            ease: 'none',
            scrollTrigger: {
              trigger: wrap,
              start: 'top bottom',
              end: 'bottom top',
              scrub: true,
            },
          }
        );
      });
    },
    { scope: section }
  );

  return (
    <section ref={section} id="projects" className="py-8 md:py-20 bg-alabaster">
      <Container>
        <div className="text-center max-w-3xl mx-auto mb-16">
          <motion.div
            initial={shouldReduce ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            <h2 className="text-3xl md:text-4xl lg:text-5xl font-serif mb-4">
              <SplitReveal as="span">Our <span className="text-blue-green">Projects</span></SplitReveal>
            </h2>
            <p className="text-lg text-gunmetal/80">
              Explore our portfolio of successful villa investments delivering exceptional returns.
            </p>
          </motion.div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {projects.map((project, index) => (
            <motion.div
              key={project.title}
              initial={shouldReduce ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: index * 0.1 }}
              className="bg-white rounded-lg overflow-hidden shadow-md group flex flex-col h-full transition-all duration-300 hover:-translate-y-1 hover:shadow-xl"
            >
              <div className="relative h-64 overflow-hidden">
                <div className="absolute inset-0 bg-gunmetal/30 z-10 group-hover:bg-gunmetal/10 transition-colors duration-300" />
                <div data-parallax-wrap className="absolute inset-0">
                  <Image
                    src={project.imageSrc}
                    alt={project.title}
                    fill
                    className="object-cover transition-transform duration-700 group-hover:scale-110"
                    sizes="(min-width: 768px) 33vw, 100vw"
                  />
                </div>
              </div>
              <div className="p-6 flex flex-col flex-1">
                <div className="flex justify-between items-start mb-3">
                  <h3 className="text-xl font-serif">{project.title}</h3>
                  <span className="text-blue-green font-medium text-sm">{project.roi}</span>
                </div>
                <p className="text-gunmetal/70 mb-3">{project.description}</p>
                <div className="flex items-center text-sm text-gunmetal/60 mb-5">
                  <span>{project.location}</span>
                </div>
                <Link href={slugs[index]} className="w-full mt-auto block">
                  <Button variant="outline" className="w-full group">
                    View Project
                    <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
                  </Button>
                </Link>
              </div>
            </motion.div>
          ))}
        </div>
        
        <div className="mt-12 text-center">
          <Button size="lg">View All Projects</Button>
        </div>
      </Container>
    </section>
  );
}
