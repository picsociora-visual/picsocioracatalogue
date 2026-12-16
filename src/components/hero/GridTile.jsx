import { useRef } from 'react';

import { gsap, prefersReducedMotion, SCRAMBLE_CHARS } from '../../lib/gsap';

const pad = (value, length) => String(value).padStart(length, '0');

const scrambleTitle = (el, text) => {
  if (prefersReducedMotion()) return;
  gsap.to(el, { duration: 0.6, overwrite: true, scrambleText: { text, chars: SCRAMBLE_CHARS, speed: 0.8 } });
};

/**
 * One photo in the hero grid: a caption line ("N°007 ... title") above the
 * photo. On hover the title scrambles, the photo zooms slightly, and crop
 * marks, ticks and a dimension line appear around it (see hero.css).
 * Its position is set every frame by useInfiniteGrid.
 */
export default function GridTile({ ref, image, number, total, width, mediaHeight }) {
  const titleRef = useRef(null);
  const dimensionsRef = useRef(null);
  const title = image.alt;

  const showDimensions = event => {
    const { naturalWidth, naturalHeight } = event.currentTarget;
    dimensionsRef.current.textContent = `${pad(number, 2)} / ${pad(total, 2)} — ${naturalWidth} × ${naturalHeight}`;
  };

  return (
    <figure
      ref={ref}
      data-tile=""
      className="hero-tile absolute top-0 left-0 block"
      style={{ width }}
      onPointerEnter={() => scrambleTitle(titleRef.current, title)}
    >
      <figcaption className="mb-2 flex items-baseline gap-2 text-[10px] leading-none whitespace-nowrap uppercase max-md:text-[14px]">
        <span ref={titleRef} className="hero-tile-title truncate text-neutral-300">
          {title}
        </span>
      </figcaption>
      <div className="relative">
        <div data-tile-media="" className="overflow-hidden bg-neutral-100" style={{ height: mediaHeight }}>
          <img
            src={image.src}
            alt={title}
            loading="lazy"
            className="size-full object-cover"
            draggable="false"
            decoding="async"
            onLoad={showDimensions}
          />
        </div>
        <span className="crop crop-tl" />
        <span className="crop crop-tr" />
        <span className="crop crop-bl" />
        <span className="crop crop-br" />
        <span className="tick tick-t" />
        <span className="tick tick-b" />
        <span className="tick tick-l" />
        <span className="tick tick-r" />
        <span className="dim text-[9px] leading-none text-neutral-400 uppercase">
          <span ref={dimensionsRef} />
        </span>
      </div>
    </figure>
  );
}
