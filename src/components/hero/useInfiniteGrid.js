import { useLayoutEffect, useRef } from 'react';

import { gsap, prefersReducedMotion } from '../../lib/gsap';
import { CELL, MARGIN, formatCoordinate } from './gridLayout';

// How quickly the view catches up with the drag (share of the gap per frame).
const FOLLOW = 0.085;
// Total drift, in px, as the mouse crosses the hero, and how fast it follows.
const PARALLAX = 70;
const PARALLAX_FOLLOW = 0.05;
// Movement before a press counts as a drag.
const DRAG_THRESHOLD = 5;
// A release within FLING_WINDOW ms of the last move throws the grid on.
const FLING_WINDOW = 80;
const FLING_MAX = 40;
const FLING_BOOST = 12;

const wrap = (value, period) => ((value % period) + period) % period;

/**
 * Drives the infinite grid: a camera that eases toward where it was dragged,
 * a slight mouse parallax, and tiles wrapped around the view every frame.
 * Also feeds the X / Y / speed readouts.
 *
 * Dragging with mouse, pen or a horizontal touch swipe moves the grid; the
 * vertical wheel and vertical swipes keep scrolling the page. A sideways
 * trackpad swipe moves the grid too.
 */
export function useInfiniteGrid({ grid, sectionRef, bgRef, tileRefs, coordXRef, coordYRef, speedRef }) {
  // Kept across rebuilds (window resizes), so the view doesn't jump back.
  const cameraRef = useRef(null);

  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!grid || !section) return undefined;

    const still = prefersReducedMotion();
    const { scale, periodX, periodY } = grid;
    const home = { x: grid.worldW / 2 - periodX / 2, y: grid.worldH / 2 - periodY / 2 };
    cameraRef.current ??= { target: { ...home }, current: { ...home } };
    const { target, current } = cameraRef.current;
    const parallax = { x: 0, y: 0, tx: 0, ty: 0 };
    const tiles = grid.tiles.map((tile, i) => ({ el: tileRefs.current[i], x: tile.x, y: tile.y }));
    let lastSpeed = -1;

    const render = () => {
      const fromX = current.x;
      const fromY = current.y;
      const follow = still ? 1 : FOLLOW;
      current.x += (target.x - current.x) * follow;
      current.y += (target.y - current.y) * follow;
      parallax.x += (parallax.tx - parallax.x) * PARALLAX_FOLLOW;
      parallax.y += (parallax.ty - parallax.y) * PARALLAX_FOLLOW;

      const offsetX = current.x + parallax.x;
      const offsetY = current.y + parallax.y;
      for (const tile of tiles) {
        if (!tile.el) continue;
        const x = wrap(tile.x + offsetX + MARGIN, periodX) - MARGIN;
        const y = wrap(tile.y + offsetY + MARGIN, periodY) - MARGIN;
        tile.el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      }

      // Crosshairs of the background land between the tiles.
      bgRef.current.style.backgroundPosition = `${(offsetX - CELL / 2) * scale}px ${(offsetY - CELL / 2) * scale}px`;
      coordXRef.current.textContent = formatCoordinate(home.x - offsetX);
      coordYRef.current.textContent = formatCoordinate(home.y - offsetY);

      const speed = Math.round(Math.hypot(current.x - fromX, current.y - fromY) * 10) / 10;
      if (speed !== lastSpeed) {
        speedRef.current.textContent = speed.toFixed(1).padStart(4, '0');
        lastSpeed = speed;
      }
    };

    // Only animate while the hero is on screen.
    render();
    let running = false;
    const setRunning = on => {
      if (on === running) return;
      running = on;
      if (on) gsap.ticker.add(render);
      else gsap.ticker.remove(render);
    };
    const observer = new IntersectionObserver(([entry]) => setRunning(entry.isIntersecting));
    observer.observe(section);

    let press = null;
    let dragging = false;
    const fling = { x: 0, y: 0, time: 0 };

    const onPointerDown = event => {
      if (event.button !== 0) return;
      press = { x: event.clientX, y: event.clientY, id: event.pointerId };
      fling.x = fling.y = 0;
    };

    const onPointerMove = event => {
      if (event.pointerType === 'mouse' && !still) {
        const box = section.getBoundingClientRect();
        parallax.tx = -((event.clientX - box.left) / box.width - 0.5) * PARALLAX;
        parallax.ty = -((event.clientY - box.top) / box.height - 0.5) * PARALLAX;
      }
      if (!press) return;

      if (!dragging) {
        if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < DRAG_THRESHOLD) return;
        dragging = true;
        section.setPointerCapture(press.id);
        section.classList.add('is-dragging');
      }

      const dx = event.clientX - press.x;
      const dy = event.clientY - press.y;
      target.x += dx / scale;
      target.y += dy / scale;
      fling.x = gsap.utils.clamp(-FLING_MAX, FLING_MAX, dx);
      fling.y = gsap.utils.clamp(-FLING_MAX, FLING_MAX, dy);
      fling.time = performance.now();
      press.x = event.clientX;
      press.y = event.clientY;
    };

    const onPointerUp = () => {
      if (dragging) {
        section.classList.remove('is-dragging');
        if (!still && performance.now() - fling.time < FLING_WINDOW) {
          target.x += (fling.x * FLING_BOOST) / scale;
          target.y += (fling.y * FLING_BOOST) / scale;
        }
      }
      press = null;
      dragging = false;
    };

    const onWheel = event => {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      target.x -= event.deltaX / scale;
    };

    const resetParallax = () => {
      parallax.tx = parallax.ty = 0;
    };

    section.addEventListener('pointerdown', onPointerDown);
    section.addEventListener('pointermove', onPointerMove);
    section.addEventListener('pointerup', onPointerUp);
    section.addEventListener('pointercancel', onPointerUp);
    section.addEventListener('pointerleave', resetParallax);
    section.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      setRunning(false);
      observer.disconnect();
      section.classList.remove('is-dragging');
      section.removeEventListener('pointerdown', onPointerDown);
      section.removeEventListener('pointermove', onPointerMove);
      section.removeEventListener('pointerup', onPointerUp);
      section.removeEventListener('pointercancel', onPointerUp);
      section.removeEventListener('pointerleave', resetParallax);
      section.removeEventListener('wheel', onWheel);
    };
  }, [grid, sectionRef, bgRef, tileRefs, coordXRef, coordYRef, speedRef]);
}
