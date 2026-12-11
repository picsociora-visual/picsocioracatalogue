import { useRef } from 'react';

import { list as highlights } from '../../assets/index.js';
import { gsap, MOTION_OK, useGSAP } from '../../lib/gsap';
import Carousel from './Carousel';

// Width / height. Photos are cropped (not stretched) to one of these shapes.
const RATIOS = [
  3 / 2, // landscape
  4 / 3, // landscape
  4 / 5, // portrait
];

// How far a photo may sit above or below the arch, in multiples of the photo size.
const SCATTER_Y = 0.25;

const randomBetween = (min, max) => min + Math.random() * (max - min);

// Only the a–f highlights, each with a random shape and height. Chosen once per
// page load, so they stay put while the carousel moves.
const heroImages = highlights.map(image => ({
  ...image,
  ratio: RATIOS[Math.floor(Math.random() * RATIOS.length)],
  offset: { y: randomBetween(-SCATTER_Y, SCATTER_Y) },
}));

export default function Hero() {
  const rootRef = useRef(null);

  // The headline drifts up and fades as you scroll into the pinned carousel.
  useGSAP(
    () => {
      gsap.matchMedia().add(MOTION_OK, () => {
        gsap.to('[data-hero-copy]', {
          yPercent: -40,
          opacity: 0,
          ease: 'none',
          scrollTrigger: { trigger: rootRef.current, start: 'top top', end: '+=70%', scrub: true },
        });
      });
    },
    { scope: rootRef }
  );

  return (
    // Tall track so there is room to scroll; the carousel stays pinned while it moves.
    <section ref={rootRef} className="relative h-[200vh]">
      <div className="sticky top-0 flex h-screen w-full items-center justify-center overflow-hidden px-4">
        <Carousel images={heroImages} className="absolute inset-0" />

        <div data-hero-copy="" className="pointer-events-none absolute inset-x-0 top-[14vh] z-10 px-4 text-center">
          <h1 className="text-5xl leading-[0.95] tracking-tight sm:text-7xl">
            <span className="block font-mono italic tracking-tighter">Picsociora</span>
          </h1>
          <p className="mx-auto mt-5 max-w-md font-mono text-sm text-white/70">Another Photo Experience</p>
        </div>
      </div>
    </section>
  );
}
