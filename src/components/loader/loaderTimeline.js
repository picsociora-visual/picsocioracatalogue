import { gsap } from "../../lib/gsap";
import { heroReveal } from "../hero/heroIntro";

const offsetBetween = (from, to) => {
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  return { x: b.left - a.left, y: b.top - a.top };
};

/**
 * The opening sequence, after studioloum.com:
 * 1. a counter runs 000 → 100 on a white screen, the logo waiting on the left;
 * 2. a stack of photo cards flips up, one after another;
 * 3. the top cards are dealt onto the hero tiles nearest the centre, while the
 *    white fades away and the logo flies into the header;
 * 4. the rest of the hero opens from the centre (see heroReveal).
 *
 * `dealt` are the tiles that receive the last cards; earlier cards fade out.
 */
export function playLoader({
  root,
  brand,
  stack,
  intro,
  cards,
  hero,
  dealt,
  headerBrand,
  onComplete,
}) {
  const dealtCards = cards.slice(cards.length - dealt.length);
  const spareCards = cards.slice(0, cards.length - dealt.length);
  const dealtMedia = dealt.map((tile) =>
    tile.querySelector("[data-tile-media]"),
  );
  const introLines = intro.querySelectorAll("span");
  const cardsStart = 0.15;
  const cardDuration = 2.05;
  const cardStagger = 0.3;
  const cardSequenceDuration =
    cardDuration + Math.max(cards.length - 1, 0) * cardStagger;
  const introLineInterval = cardSequenceDuration / introLines.length;
  const landingSpot = (i) => {
    const media = dealtMedia[i].getBoundingClientRect();
    const origin = stack.getBoundingClientRect();
    return {
      x: media.left - origin.left,
      y: media.top - origin.top,
      width: media.width,
      height: media.height,
    };
  };

  gsap.set(headerBrand, { autoAlpha: 0 });
  gsap.set(cards, {
    autoAlpha: 0,
    yPercent: 70,
    rotationX: -55,
    rotation: () => gsap.utils.random(-14, 14),
    scale: 0.8,
    transformPerspective: 1400,
  });

  const tl = gsap.timeline({ defaults: { ease: "expo.out" }, onComplete });

  gsap.set(introLines, { autoAlpha: 0, y: 18 });
  tl.fromTo(
    intro,
    { autoAlpha: 0 },
    { autoAlpha: 1, duration: 0.8, ease: "power1.out" },
    0,
  );
  introLines.forEach((line, index) => {
    const start = cardsStart + index * introLineInterval;
    tl.to(
      line,
      { autoAlpha: 1, y: 0, duration: 0.45, ease: "power2.out" },
      start,
    );
    if (index < introLines.length - 1) {
      const nextStart = cardsStart + (index + 1) * introLineInterval;
      tl.to(
        line,
        { autoAlpha: 0, y: -16, duration: 0.25, ease: "power1.in" },
        nextStart - 0.25,
      );
    }
  });
  tl.to(
    cards,
    {
      autoAlpha: 1,
      yPercent: 0,
      rotationX: 0,
      scale: 1,
      rotation: (i) => (i === cards.length - 1 ? 0 : gsap.utils.random(-5, 5)),
      duration: cardDuration,
      stagger: cardStagger,
    },
    cardsStart,
  );

  tl.addLabel("deal", "+=0.15");
  tl.to(
    intro,
    { autoAlpha: 0, duration: 0.6, ease: "power1.in" },
    "deal",
  );
  if (dealtCards.length) {
    tl.to(
      dealtCards,
      {
        x: (i) => landingSpot(i).x,
        y: (i) => landingSpot(i).y,
        width: (i) => landingSpot(i).width,
        height: (i) => landingSpot(i).height,
        rotation: 0,
        duration: 1.2,
        ease: "reveal",
        stagger: { each: 0.07, from: "end" },
      },
      "deal",
    );
  }
  tl.addLabel("dealt", ">");

  if (spareCards.length)
    tl.to(
      spareCards,
      { autoAlpha: 0, duration: 0.4, ease: "power1.out" },
      "deal",
    );
  tl.to(
    root,
    {
      backgroundColor: "rgba(255, 255, 255, 0)",
      duration: 0.8,
      ease: "power1.inOut",
    },
    "deal+=0.3",
  );
  if (headerBrand)
    tl.to(
      brand,
      { ...offsetBetween(brand, headerBrand), duration: 1.2, ease: "reveal" },
      "deal",
    );

  // Swap the cards and flying logo for the real tiles and header logo.
  tl.set([root, brand], { autoAlpha: 0 }, "dealt");
  tl.set(headerBrand, { autoAlpha: 1 }, "dealt");

  const revealAt = tl.labels.deal + 0.3;
  tl.add(
    heroReveal(hero, { dealt, dealtAt: tl.labels.dealt - revealAt }),
    revealAt,
  );

  return tl;
}
