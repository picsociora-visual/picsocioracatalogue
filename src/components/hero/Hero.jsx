import { useLayoutEffect, useMemo, useRef, useState } from 'react';

import GridTile from './GridTile';
import { buildGrid, CELL } from './gridLayout';
import { useInfiniteGrid } from './useInfiniteGrid';
import './hero.css';

const RESIZE_DELAY = 150;

/** Size of the hero, re-measured (debounced) whenever its box changes. */
function useSize(ref) {
  const [size, setSize] = useState(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return undefined;

    const measure = () => {
      const { width, height } = element.getBoundingClientRect();
      setSize(previous =>
        previous?.width === width && previous?.height === height ? previous : { width, height }
      );
    };
    measure();

    let timer;
    const observer = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(measure, RESIZE_DELAY);
    });
    observer.observe(element);

    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [ref]);

  return size;
}

/**
 * Full-screen hero after studioloum.com: an endless grid of the studio's
 * photos on a drafting-paper background. Drag (or swipe sideways) to explore;
 * readouts show the camera position and speed.
 *
 * The entrance is played by the Loader: `onReady(section)` is called once the
 * first grid is laid out, with every tile in place.
 */
export default function Hero({ images = [], onReady }) {
  const sectionRef = useRef(null);
  const bgRef = useRef(null);
  const tileRefs = useRef([]);
  const coordXRef = useRef(null);
  const coordYRef = useRef(null);
  const speedRef = useRef(null);

  const size = useSize(sectionRef);
  const grid = useMemo(() => size && buildGrid(images, size.width, size.height), [images, size]);

  useInfiniteGrid({ grid, sectionRef, bgRef, tileRefs, coordXRef, coordYRef, speedRef });

  // Runs after useInfiniteGrid has positioned the tiles.
  const hasGrid = Boolean(grid);
  useLayoutEffect(() => {
    if (hasGrid) onReady?.(sectionRef.current);
  }, [hasGrid, onReady]);

  return (
    <section
      ref={sectionRef}
      aria-label="Photo grid. Drag to explore."
      className="hero-grid relative h-svh w-full touch-pan-y overflow-hidden bg-white font-gothic text-neutral-950 select-none"
    >
      <div
        ref={bgRef}
        data-grid-bg=""
        aria-hidden="true"
        className="hero-grid-bg absolute inset-0"
        style={grid ? { backgroundSize: `${CELL * grid.scale}px ${CELL * grid.scale}px` } : undefined}
      />

      {grid && (
        <div className="absolute top-0 left-0 origin-top-left" style={{ transform: `scale(${grid.scale})` }}>
          {grid.tiles.map((tile, i) => (
            <GridTile
              key={tile.key}
              ref={el => {
                tileRefs.current[i] = el;
              }}
              image={images[tile.imageIndex]}
              number={tile.imageIndex + 1}
              total={images.length}
              width={tile.width}
              mediaHeight={tile.mediaHeight}
            />
          ))}
        </div>
      )}

      {/* Readouts: camera position under the header, scale and speed at the bottom. */}
      <div
        data-hud=""
        className="pointer-events-none absolute inset-x-0 top-[5.25rem] z-10 hidden justify-between px-4 text-[10px] text-neutral-400 uppercase tabular-nums md:flex"
      >
        <span>
          X <span ref={coordXRef} className="text-neutral-950">+0000.00</span>
        </span>
        <span>
          Y <span ref={coordYRef} className="text-neutral-950">+0000.00</span>
        </span>
      </div>
      <div
        data-hud=""
        className="pointer-events-none absolute bottom-5 left-4 z-10 hidden text-[10px] text-neutral-400 uppercase md:block"
      >
        <div className="mb-1.5 h-1.5 w-[100px] border-x border-b border-neutral-400" />
        100 px — drag to explore
      </div>
      <div
        data-hud=""
        className="pointer-events-none absolute right-4 bottom-5 z-10 hidden text-[10px] text-neutral-400 uppercase tabular-nums md:block"
      >
        Speed <span ref={speedRef} className="text-neutral-950">00.0</span>
      </div>

    </section>
  );
}
