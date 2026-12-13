import { gsap, SCRAMBLE_CHARS } from '../../lib/gsap';

// Seconds of delay per px a tile sits from the centre, capped at MAX_DISTANCE.
const DELAY_PER_PX = 0.0006;
const MAX_DISTANCE = 1500;

export const isOnScreen = el => {
  const box = el.getBoundingClientRect();
  return box.right > 0 && box.bottom > 0 && box.left < innerWidth && box.top < innerHeight;
};

const isFullyOnScreen = el => {
  const box = el.getBoundingClientRect();
  return box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight;
};

const distanceFromCentre = el => {
  const { left, top, width, height } = el.getBoundingClientRect();
  return Math.hypot(left + width / 2 - innerWidth / 2, top + height / 2 - innerHeight / 2);
};

/** Up to `count` matching on-screen tiles nearest the centre, whole tiles first. */
export function pickCentreTiles(section, count, matches = () => true) {
  return gsap.utils
    .toArray('[data-tile]', section)
    .filter(tile => isOnScreen(tile) && matches(tile))
    .sort(
      (a, b) =>
        Number(isFullyOnScreen(b)) - Number(isFullyOnScreen(a)) || distanceFromCentre(a) - distanceFromCentre(b)
    )
    .slice(0, count);
}

const scrambleIn = (tl, span, at) => {
  const text = span.textContent.trim();
  tl.to(span, { duration: 0.8, ease: 'none', scrambleText: { text, chars: SCRAMBLE_CHARS, speed: 0.8 } }, at);
};

/**
 * Hides the hero ready for its entrance and returns the entrance timeline.
 *
 * The background fades up, tiles open from the centre outward (fade plus an
 * inset clip), their captions rise and scramble, and the readouts fade in.
 * `dealt` tiles are left to the loader, which lays photo cards over them:
 * they appear at `dealtAt` seconds into this timeline, captions with them.
 */
export function heroReveal(section, { dealt = [], dealtAt = 0 } = {}) {
  const tiles = gsap.utils.toArray('[data-tile]', section).filter(tile => !dealt.includes(tile));
  const media = tiles.map(tile => tile.querySelector('[data-tile-media]'));
  const captionsOf = tile => gsap.utils.toArray('figcaption > span', tile);
  const hud = gsap.utils.toArray('[data-hud]', section);
  const background = section.querySelector('[data-grid-bg]');
  const delays = media.map(el => Math.min(distanceFromCentre(el), MAX_DISTANCE) * DELAY_PER_PX);
  const delayOf = index => delays[index];

  gsap.set([background, ...hud, ...tiles, ...dealt], { autoAlpha: 0 });
  gsap.set(media, { clipPath: 'inset(50% 50% 50% 50%)' });
  gsap.set([...tiles, ...dealt].flatMap(captionsOf), { autoAlpha: 0, yPercent: 60 });

  const tl = gsap.timeline();
  tl.to(background, { autoAlpha: 1, duration: 1, ease: 'power1.out' }, 0);
  tl.to(tiles, { autoAlpha: 1, duration: 0.4, ease: 'power1.out', stagger: delayOf }, 0);
  tl.to(media, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.9, ease: 'reveal', stagger: delayOf }, 0);
  tl.to(hud, { autoAlpha: 1, duration: 0.6, stagger: 0.08, ease: 'power1.out' }, 0.2);

  tiles.forEach((tile, i) => {
    const at = 0.35 + delays[i];
    tl.to(captionsOf(tile), { autoAlpha: 1, yPercent: 0, duration: 0.7, ease: 'expo.out' }, at);
    if (isOnScreen(tile)) captionsOf(tile).forEach(span => scrambleIn(tl, span, at));
  });

  if (dealt.length) {
    tl.set(dealt, { autoAlpha: 1 }, dealtAt);
    const captions = dealt.flatMap(captionsOf);
    tl.to(captions, { autoAlpha: 1, yPercent: 0, duration: 0.7, ease: 'expo.out', stagger: 0.04 }, dealtAt);
    captions.forEach(span => scrambleIn(tl, span, dealtAt));
  }

  return tl;
}
