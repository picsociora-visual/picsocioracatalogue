import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { LOGO_SRC } from '../../constant/constant';
import { prefersReducedMotion } from '../../lib/gsap';
import { pickCentreTiles } from '../hero/heroIntro';
import { playLoader } from './loaderTimeline';

const CARD_COUNT = 5;
// Start anyway if the photos or fonts take longer than this to load.
const MAX_WAIT = 5000;

/**
 * Opening screen. Covers the page until the hero is ready, then plays the
 * sequence in loaderTimeline.js and removes itself. Skipped entirely for
 * people who prefer reduced motion.
 *
 * `hero` is the hero section element, from Hero's onReady.
 */
export default function Loader({ images = [], hero }) {
  const [active, setActive] = useState(() => !prefersReducedMotion());
  const rootRef = useRef(null);
  const brandRef = useRef(null);
  const stackRef = useRef(null);
  const introRef = useRef(null);
  const cardRefs = useRef([]);

  // Hold the page at the top while the loader is up.
  useLayoutEffect(() => {
    if (!active) return undefined;
    const html = document.documentElement;
    const previousOverflow = html.style.overflow;
    const previousScrollRestoration = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
    html.style.overflow = 'hidden';
    return () => {
      html.style.overflow = previousOverflow;
      history.scrollRestoration = previousScrollRestoration;
    };
  }, [active]);

  useEffect(() => {
    if (!active || !hero) return undefined;

    // The last cards take the photos of the tiles they will land on.
    const cards = cardRefs.current;
    const highlightSources = new Set(images.map(({ src }) => new URL(src, document.baseURI).href));
    const dealt = pickCentreTiles(hero, cards.length, tile =>
      highlightSources.has(tile.querySelector('img').src)
    );
    const dealtCards = cards.slice(cards.length - dealt.length);
    dealtCards.forEach((card, i) => {
      card.querySelector('img').src = dealt[i].querySelector('img').src;
    });

    let timeline;
    let cancelled = false;
    const loaded = Promise.all([
      document.fonts.ready,
      ...cards.map(card => card.querySelector('img').decode().catch(() => { })),
    ]);
    const timeout = new Promise(resolve => setTimeout(resolve, MAX_WAIT));

    Promise.race([loaded, timeout]).then(() => {
      if (cancelled) return;
      timeline = playLoader({
        root: rootRef.current,
        brand: brandRef.current,
        stack: stackRef.current,
        intro: introRef.current,
        cards,
        hero,
        dealt,
        headerBrand: document.querySelector('[data-brand]'),
        onComplete: () => setActive(false),
      });
    });

    return () => {
      cancelled = true;
      timeline?.kill();
    };
  }, [active, hero, images]);

  if (!active) return null;

  const cardImages = Array.from({ length: CARD_COUNT }, (_, i) => images[i % images.length]?.src);

  return (
    <>
      <div
        ref={rootRef}
        data-lenis-prevent=""
        aria-hidden="true"
        className="fixed inset-0 z-50 bg-white font-gothic text-neutral-950"
      >
        <div ref={stackRef} className="absolute top-1/2 left-1/2 aspect-4/5 w-[70vw] md:w-[20vw] -translate-1/2">
          {cardImages.map((src, i) => (
            <div
              key={i}
              ref={el => {
                cardRefs.current[i] = el;
              }}
              className="invisible absolute inset-0 overflow-hidden bg-neutral-200"
            >
              <img src={src} alt="" className="size-full object-cover" draggable="false" />
            </div>
          ))}
        </div>
        <p ref={introRef} className="pointer-events-none absolute inset-0 z-10 text-center leading-[0.88] text-white opacity-0 mix-blend-difference">
          <span className='absolute inset-0 flex items-center justify-center px-4 text-[clamp(5rem,12vw,10rem)] tracking-medium font-thin font-footlight'>Let&apos;s make</span>
          <span className='absolute inset-0 flex items-center justify-center px-4 text-[clamp(5rem,12vw,10rem)] tracking-medium font-thin font-footlight'>another</span>
          <span className='absolute inset-0 flex items-center justify-center px-4 text-[clamp(5rem,12vw,10rem)] tracking-medium font-thin font-footlight'>photo <br /> experience</span>
        </p>
        <p className="pointer-events-none absolute inset-x-4 bottom-2 z-10 flex items-center justify-between font-mono text-[11px] text-black/50">
          <span>Photo Catalogue</span>
          <span>{new Date().getFullYear()}</span>
        </p>
      </div>

      {/* Outside the white layer so its difference blend reaches the page,
          like the header logo it flies into. */}
      <img
        ref={brandRef}
        src={LOGO_SRC}
        alt=""
        aria-hidden="true"
        className="pointer-events-none fixed top-2 left-1/2 z-51 hidden h-10 w-auto -translate-x-1/2 mix-blend-difference sm:block sm:h-7"
      />
    </>
  );
}
