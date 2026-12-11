// Editorial "contact sheet": photos scattered over an off-white page, with
// bracketed Courier labels and small captions. Photos drift with scroll (parallax).
import { useRef } from 'react';

import { gsap, MOTION_OK, useGSAP } from '../../lib/gsap';
import CatalogueHeader from './CatalogueHeader';
import CatalogueItem from './CatalogueItem';
import { slotFor } from './layout';

export default function Catalogue({ images = [], year = new Date().getFullYear() }) {
  const rootRef = useRef(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add(MOTION_OK, () => {
        // Each photo slides gently inside its frame, so the frame acts like a window.
        gsap.utils.toArray('[data-parallax-img]').forEach(img => {
          gsap.fromTo(
            img,
            { yPercent: -4, scale: 1.1 },
            {
              yPercent: 4,
              scale: 1.1,
              ease: 'none',
              scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true },
            }
          );
        });

        // The title rises a little slower than the page.
        gsap.from('[data-catalogue-title]', {
          y: 50,
          ease: 'none',
          scrollTrigger: { trigger: '[data-catalogue-title]', start: 'top bottom', end: 'bottom 40%', scrub: true },
        });
      });

      // Whole photos drift at slightly different speeds; desktop only, where the grid is scattered.
      mm.add(`${MOTION_OK} and (min-width: 768px)`, () => {
        gsap.utils.toArray('[data-speed]').forEach(item => {
          const speed = Number(item.dataset.speed);
          gsap.fromTo(
            item,
            { y: speed },
            {
              y: -speed,
              ease: 'none',
              scrollTrigger: { trigger: item, start: 'top bottom', end: 'bottom top', scrub: true },
            }
          );
        });
      });
    },
    { scope: rootRef, dependencies: [images] }
  );

  return (
    <section ref={rootRef} id="catalogue" className="relative z-10 px-3 py-16 sm:px-6 sm:py-24">
      <div className="mx-auto max-w-360 bg-paper px-5 pb-6 pt-6 text-black sm:px-10 sm:pt-8">
        <CatalogueHeader year={year} count={images.length} />

        <ul className="mt-14 grid grid-cols-6 gap-x-4 gap-y-12 sm:mt-28 md:grid-cols-12 md:gap-x-6 md:gap-y-16">
          {images.map((image, index) => (
            <CatalogueItem key={image.src} image={image} index={index} slot={slotFor(index)} />
          ))}
        </ul>

        <div className="mt-24 flex justify-between font-mono text-[10px] uppercase tracking-wider text-black/60 sm:mt-32">
          <span>PicSociora Catalogue</span>
          <span>© {year}</span>
          <span>Page 01</span>
        </div>
      </div>
    </section>
  );
}
