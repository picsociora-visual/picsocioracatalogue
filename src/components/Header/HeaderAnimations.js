import gsap from 'gsap';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
import { useGSAP } from '@gsap/react';

// All GSAP motion for the Header. Timings and eases are taken from the
// reference site's own scripts.

gsap.registerPlugin(ScrambleTextPlugin, useGSAP);

const PANEL_EASE = 'back.out(1.15)';

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Scrambles `el` into `text`. Without motion the text is swapped instantly. */
export function scramble(el, text, { chars, duration = 0.5, speed = 0.8, ease } = {}) {
  if (prefersReducedMotion()) {
    el.textContent = text;
    return null;
  }
  return gsap.to(el, {
    duration,
    ease,
    overwrite: true,
    scrambleText: { text, chars, speed },
  });
}

/**
 * Entrance: the wordmark fades in, the right-hand lines scramble in one after
 * another, and the bottom menu rises from below the viewport.
 * Returns the timeline (null when motion is reduced).
 */
export function playIntro({ brand, lines, nav, chars }) {
  if (prefersReducedMotion()) return null;

  gsap.set(brand, { autoAlpha: 0 });
  gsap.set(nav, { yPercent: 200 });
  lines.forEach(({ el }) => gsap.set(el, { textContent: '' }));

  const tl = gsap.timeline({ defaults: { ease: 'expo.out' }, delay: 0.15 });
  tl.to(brand, { autoAlpha: 1, duration: 0.6, ease: 'power1.out' }, 0);
  tl.to(nav, { yPercent: 0, duration: 1 }, 0.2);
  lines.forEach(({ el, text }, i) => {
    tl.to(
      el,
      { duration: 1.2, ease: 'none', scrambleText: { text, chars, speed: 0.6 } },
      i === 0 ? 0 : '<0.06',
    );
  });
  return tl;
}

/**
 * Resizes the menu shell around a DOM change (FLIP): measure, change, measure
 * again, then spring between the two sizes.
 */
export function resizeShell(shell, changeDom) {
  const from = shell.getBoundingClientRect();
  gsap.set(shell, { clearProps: 'width,height' });
  changeDom();
  const to = shell.getBoundingClientRect();

  if (prefersReducedMotion()) return null;
  return gsap.fromTo(
    shell,
    { width: from.width, height: from.height },
    { width: to.width, height: to.height, duration: 0.75, ease: PANEL_EASE, clearProps: 'width,height' },
  );
}

/** About panel items rise out of a blur, one after another. */
export function revealPanelItems(items) {
  if (prefersReducedMotion()) {
    gsap.set(items, { autoAlpha: 1, y: 0, filter: 'none' });
    return null;
  }
  return gsap.fromTo(
    items,
    { autoAlpha: 0, y: 14, filter: 'blur(6px)' },
    { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.6, stagger: 0.05, ease: 'expo.out', delay: 0.12 },
  );
}

/** About panel items blur out quickly, last one first, then `onComplete`. */
export function hidePanelItems(items, onComplete) {
  if (prefersReducedMotion()) {
    onComplete();
    return null;
  }
  return gsap.to(items, {
    autoAlpha: 0,
    y: 8,
    filter: 'blur(4px)',
    duration: 0.2,
    stagger: { each: 0.02, from: 'end' },
    ease: 'power1.in',
    onComplete,
  });
}
