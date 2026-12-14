// Editorial "contact sheet": photos scattered over an off-white page, with
// bracketed Courier labels and small captions. Photos drift with scroll (parallax).
import { useMemo, useRef } from 'react';

import { gsap, MOTION_OK, useGSAP } from '../../lib/gsap';
import CatalogueHeader from './CatalogueHeader';
import CatalogueItem from './CatalogueItem';
import { slotFor } from './layout';

const POSITION_SEED = Math.floor(Math.random() * 2147483646) + 1;

const shuffleCategory = (images, salt) => {
  const shuffled = [...images];
  let seed = (POSITION_SEED + salt) % 2147483647;
  const nextRandom = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(nextRandom() * (index + 1));
    [shuffled[index], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[index]];
  }
  return shuffled;
};

const arrangeCatalogueImages = (images, featuredImages) => {
  const featuredSources = new Set(featuredImages.map(({ src }) => src));
  const featured = images.filter(({ src }) => featuredSources.has(src));
  const remaining = images.filter(({ src }) => !featuredSources.has(src));
  const group = shuffleCategory(remaining.filter(image => image.category === 'group'), 1);
  const closeup = shuffleCategory(remaining.filter(image => image.category === 'closeup'), 2);
  const regular = shuffleCategory(remaining.filter(image => image.category !== 'group' && image.category !== 'closeup'), 3);
  const arranged = [];
  const take = (...categories) => {
    const category = categories.find(items => items.length);
    return category?.shift();
  };

  while (group.length || closeup.length || regular.length) {
    arranged.push(
      take(group, regular, closeup),
      take(closeup, regular, group),
      take(closeup, regular, group),
      take(regular, group, closeup),
    );
  }

  return [...featured, ...arranged.filter(Boolean)];
};

export default function Catalogue({ images = [], featuredImages = [], year = new Date().getFullYear() }) {
  const rootRef = useRef(null);
  const catalogueImages = useMemo(() => arrangeCatalogueImages(images, featuredImages), [images, featuredImages]);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add(MOTION_OK, () => {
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
          {catalogueImages.map((image, index) => (
            <CatalogueItem key={image.src} image={image} index={index} slot={slotFor(index, image.category)} />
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
