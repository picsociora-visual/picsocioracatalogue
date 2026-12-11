import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';

// Where the arch's peak sits (fraction of container height, item centre line).
const PEAK_Y = 0.68;
const PEAK_Y_PHONE = 0.6;
// Overlap between neighbours, as a fraction of the base item size (negative = overlap).
const GAP = -0.08;
// How much items shrink at the left/right edges (0.22 = 78% size at the edge).
const EDGE_SHRINK = 0.22;
// Few photos are repeated until there are at least this many, so the loop never shows a gap.
const MIN_ITEMS = 18;
// Below this width the layout switches to phone sizing.
const PHONE_WIDTH = 768;

const repeatToFill = images => {
  if (!images.length) return [];
  const copies = Math.ceil(MIN_ITEMS / images.length);
  return Array.from({ length: copies }, () => images).flat();
};

/**
 * Photos drifting left → right along an arch: highest in the middle,
 * curving down and out of frame at both sides. Loops forever.
 *
 * Each image: { src, alt, ratio?, offset? }
 * - ratio: width / height to crop to (all photos get roughly the same area).
 * - offset.y: vertical nudge, in multiples of the item size.
 *
 * speed: drift speed in container widths per second.
 * hoverSpeed: speed multiplier while the pointer is over the carousel.
 * arcDrop: how far the arch falls at the edges. Scaled by the container's shape, so the
 *   arch stays gentle on tall, narrow (phone) screens.
 * scrollFactor: pixels of drift per pixel of page scroll (0 turns scroll off).
 */
export default function Carousel({
  images = [],
  speed = 0.04,
  hoverSpeed = 0.25,
  arcDrop = 0.37,
  scrollFactor = 1,
  className = ''
}) {
  const rootRef = useRef(null);
  const config = useRef(null);
  const items = useMemo(() => repeatToFill(images), [images]);

  // Keep settings current for the animation loop without restarting it.
  useLayoutEffect(() => {
    config.current = { speed, hoverSpeed, arcDrop, scrollFactor };
  });

  useEffect(() => {
    const root = rootRef.current;
    const els = Array.from(root.querySelectorAll('[data-arc-item]'));
    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');

    let width = 0;
    let height = 0;
    let base = 0;
    let total = 0;
    let slots = [];
    let dropRange = 0;
    let peakY = PEAK_Y;

    const measure = () => {
      width = root.clientWidth;
      height = root.clientHeight;
      const phone = width < PHONE_WIDTH;
      peakY = phone ? PEAK_Y_PHONE : PEAK_Y;
      base = Math.min(height * 0.32, width * (phone ? 0.42 : 0.21));
      // The arch's drop is measured against a 16:10-ish box, never taller than the screen.
      dropRange = Math.min(height, width * 0.625);
      let x = 0;
      slots = items.map((image, i) => {
        const ratio = image.ratio > 0 ? image.ratio : 1;
        const w = base * Math.sqrt(ratio);
        const h = base / Math.sqrt(ratio);
        els[i].style.width = `${w}px`;
        els[i].style.height = `${h}px`;
        const slot = { w, h, start: x + w / 2, dy: (image.offset?.y ?? 0) * base * 0.4 };
        x += w + base * GAP;
        return slot;
      });
      // Never shorter than the screen plus a few photos, so the wrap point is always off-screen.
      total = Math.max(x, width + base * 4);
    };

    let offset = 0;
    let current = motion?.matches ? 0 : 1;
    let hovered = false;
    let last = 0;
    let raf = 0;

    const render = () => {
      const cfg = config.current;
      const half = width / 2;
      for (let i = 0; i < slots.length; i++) {
        const { w, h, start, dy } = slots[i];
        const el = els[i];
        // Position along the strip, wrapped so it runs from -total/2 to total/2 around the centre.
        const along = (((start + offset + total / 2) % total) + total) % total;
        const x = along - total / 2;
        if (Math.abs(x) > half + w) {
          el.style.visibility = 'hidden';
          continue;
        }
        const n = x / half;
        const y = height * peakY + cfg.arcDrop * dropRange * n * n + dy;
        const scale = 1 - EDGE_SHRINK * Math.min(1, Math.abs(n));
        el.style.visibility = '';
        el.style.zIndex = String(1000 - Math.round(Math.abs(x)));
        el.style.transform = `translate3d(${(half + x - w / 2).toFixed(2)}px, ${(y - h / 2).toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
      }
    };

    const frame = now => {
      const cfg = config.current;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      const want = motion?.matches ? 0 : hovered ? cfg.hoverSpeed : 1;
      current += (want - current) * (1 - Math.exp(-dt / 0.35));
      offset += current * cfg.speed * width * dt;
      render();
      raf = requestAnimationFrame(frame);
    };

    let lastScroll = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      offset += (y - lastScroll) * config.current.scrollFactor;
      lastScroll = y;
    };
    const onEnter = () => {
      hovered = true;
    };
    const onLeave = () => {
      hovered = false;
    };

    measure();
    render();
    raf = requestAnimationFrame(frame);

    const resizeObserver = new ResizeObserver(() => {
      measure();
      render();
    });
    resizeObserver.observe(root);
    window.addEventListener('scroll', onScroll, { passive: true });
    root.addEventListener('pointerenter', onEnter);
    root.addEventListener('pointerleave', onLeave);

    return () => {
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      window.removeEventListener('scroll', onScroll);
      root.removeEventListener('pointerenter', onEnter);
      root.removeEventListener('pointerleave', onLeave);
    };
  }, [items]);

  return (
    <div ref={rootRef} className={`isolate overflow-hidden ${className || 'relative'}`} aria-hidden="true">
      {items.map((image, index) => (
        <div
          // Photos can repeat, so the index keeps keys unique.
          key={index}
          data-arc-item=""
          className="group absolute left-0 top-0 origin-center will-change-transform"
          style={{ visibility: 'hidden' }}
        >
          <img
            src={image.src}
            alt={image.alt ?? ''}
            draggable={false}
            decoding="async"
            className="pointer-events-none block h-full w-full object-cover transition-transform duration-450 ease-[cubic-bezier(0.2,0.8,0.2,1)] group-hover:scale-104 motion-reduce:transition-none [-webkit-user-drag:none]"
          />
        </div>
      ))}
    </div>
  );
}
