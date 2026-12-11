import { useRef } from 'react';

import { LOGO_SRC } from '../../constant/constant';
import { gsap, MOTION_OK, useGSAP } from '../../lib/gsap';

// Large logo fixed behind the page at 50% opacity. It sinks slightly over the
// length of the page (parallax).
export default function BackgroundLogo() {
  const logoRef = useRef(null);

  useGSAP(() => {
    gsap.matchMedia().add(MOTION_OK, () => {
      gsap.to(logoRef.current, {
        yPercent: 15,
        scale: 0.94,
        ease: 'none',
        scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: true },
      });
    });
  });

  return (
    <img
      ref={logoRef}
      src={LOGO_SRC}
      alt=""
      aria-hidden="true"
      className="pointer-events-none fixed left-1/2 top-1/2 z-0 w-200 max-w-[90vw] -translate-x-1/2 -translate-y-1/2 select-none opacity-50"
    />
  );
}
