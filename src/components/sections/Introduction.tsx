"use client";

import { Container } from "@/components/ui/Container";
import { Button } from "@/components/ui/Button";
import { Magnetic } from "@/components/ui/Magnetic";
import { SplitReveal } from "@/components/ui/SplitReveal";
import { motion } from "framer-motion";
import Image from "next/image";
import taboLogo from "@/images/logos/TABO-Brandmark-Black.svg";
import { ChevronRight } from "lucide-react";
import { useScrollAnimation, fadeInVariants, fadeInUpVariants } from "@/hooks/useScrollAnimation";
import { createSmoothScrollHandler } from "@/lib/utils/smoothScroll";

export function Introduction() {
  const titleAnimation = useScrollAnimation({ threshold: 0.1 });
  const subtitleAnimation = useScrollAnimation({ threshold: 0.1 });
  const ctaAnimation = useScrollAnimation({ threshold: 0.1 });
  const statsAnimation = useScrollAnimation({ threshold: 0.1 });
  const smoothScrollHandler = createSmoothScrollHandler(80);

  // Function to handle smooth scrolling to sections
  const handleSectionScroll = (sectionId: string) => {
    const section = document.getElementById(sectionId);
    if (section) {
      section.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <section id="introduction" className="py-8 md:py-20 bg-alabaster relative overflow-hidden">
      {/* Decorative background elements */}
      <div className="absolute inset-0 -z-10">
        {/* Subtle floating elements */}
        <motion.div
          animate={{
            y: [0, 15, 0],
            opacity: [0.4, 0.5, 0.4],
            transition: {
              duration: 6,
              repeat: Infinity,
              ease: "easeInOut",
            }
          }}
          className="absolute top-[30%] left-[20%] w-32 h-32 rounded-full bg-lion/10 blur-3xl"
        />
        
        <motion.div
          animate={{
            y: [0, -20, 0],
            opacity: [0.3, 0.4, 0.3],
            transition: {
              duration: 8,
              repeat: Infinity,
              ease: "easeInOut",
              delay: 1
            }
          }}
          className="absolute bottom-[30%] right-[20%] w-48 h-48 rounded-full bg-moss-green/10 blur-3xl"
        />
      </div>
      
      <Container>
        <div className="max-w-4xl mx-auto text-center">
          <motion.div
            ref={titleAnimation.ref}
            initial="hidden"
            animate={titleAnimation.controls}
            variants={fadeInVariants}
            className="overflow-hidden"
          >
            <motion.h2 
              className="text-4xl md:text-5xl lg:text-6xl font-serif font-medium leading-tight mb-2"
              variants={{
                hidden: { y: 80 },
                visible: { 
                  y: 0,
                  transition: { 
                    duration: 1.2, 
                    ease: [0.25, 0.1, 0.25, 1.0]
                  }
                }
              }}
            >
              <SplitReveal as="span">Invest in Your <span className="text-blue-green">Dream Villa</span> in Uluwatu, Bali</SplitReveal>
            </motion.h2>
          </motion.div>
          
          <motion.div
            ref={subtitleAnimation.ref}
            initial="hidden"
            animate={subtitleAnimation.controls}
            variants={fadeInUpVariants}
            transition={{ delay: 0.4 }}
            className="overflow-hidden"
          >
            <p className="font-cursive text-xl md:text-2xl text-gunmetal/90 mb-8 max-w-3xl mx-auto mt-8 leading-relaxed tracking-wide px-4 font-medium">
              End-to-end luxury villa investment with guaranteed 16-20% annual ROI. From land acquisition to property management, we handle everything.
            </p>
          </motion.div>
          
          <motion.div
            ref={ctaAnimation.ref}
            initial="hidden"
            animate={ctaAnimation.controls}
            variants={fadeInUpVariants}
            transition={{ delay: 0.6 }}
            className="flex flex-col sm:flex-row gap-4 justify-center"
          >
            <Magnetic>
            <Button 
              size="lg" 
              className="relative overflow-hidden group"
              onClick={() => handleSectionScroll('contact')}
            >
              <span className="relative z-10">Start Your Investment</span>
              <motion.div 
                className="absolute inset-0 bg-blue-green/90 z-0"
                initial={{ x: '100%' }}
                whileHover={{ x: 0 }}
                transition={{ duration: 0.3, ease: "easeInOut" }}
              />
            </Button>
            </Magnetic>
            <Button 
              variant="outline" 
              size="lg" 
              className="group"
              onClick={() => handleSectionScroll('projects')}
            >
              Learn More
              <motion.div
                animate={{ x: [0, 5, 0] }}
                transition={{
                  duration: 1.5,
                  repeat: Infinity,
                  repeatType: "reverse",
                }}
              >
                <ChevronRight className="ml-2 h-4 w-4" />
              </motion.div>
            </Button>
          </motion.div>
          
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeInUpVariants}
            transition={{ delay: 0.7 }}
            className="mt-6 md:mt-8 flex flex-col items-center gap-3"
          >
            <span className="text-sm uppercase tracking-widest text-gunmetal/60">Partnered with</span>
            <a href="https://tabo.ooo/" target="_blank" rel="noopener noreferrer" aria-label="TABO website">
              <Image src={taboLogo} alt="TABO" width={140} height={40} className="h-8 w-auto opacity-80" />
            </a>
          </motion.div>
          
          <motion.div
            ref={statsAnimation.ref}
            initial="hidden"
            animate={statsAnimation.controls}
            variants={{
              hidden: { opacity: 0 },
              visible: { 
                opacity: 1,
                transition: { 
                  staggerChildren: 0.2,
                  delayChildren: 0.8
                } 
              }
            }}
            className="mt-20"
          >
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8 md:gap-12">
              {[
                { stat: "18-28%", label: "Annual ROI" },
                { stat: "50+", label: "Projects Completed" },
                { stat: "7+ Years", label: "Experience" },
                { stat: "24/7", label: "Customer Support" }
              ].map((item, index) => (
                <motion.div 
                  key={index} 
                  className="text-center relative"
                  variants={fadeInUpVariants}
                  whileHover={{ 
                    scale: 1.05,
                    transition: { duration: 0.3 } 
                  }}
                >
                  <div className="relative z-10">
                    <p className="font-serif text-3xl md:text-4xl font-medium text-blue-green">{item.stat}</p>
                    <p className="text-gunmetal/70 mt-2">{item.label}</p>
                  </div>
                  
                  {/* Card hover background effect */}
                  <motion.div 
                    className="absolute -inset-4 rounded-lg bg-gunmetal/5 opacity-0 transition-opacity duration-300"
                    initial={{ opacity: 0 }}
                    whileHover={{ opacity: 1 }}
                    transition={{ duration: 0.3 }}
                  />
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>
      </Container>
    </section>
  );
}
