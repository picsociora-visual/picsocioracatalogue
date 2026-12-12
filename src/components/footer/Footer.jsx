import { useRef } from 'react';

import { CONTACT_PERSON, LOGO_SRC, SOCIALS, STUDIO } from '../../constant/constant';
import { gsap, MOTION_OK, useGSAP } from '../../lib/gsap';
import ContactBlock from './ContactBlock';

export default function Footer() {
  const rootRef = useRef(null);

  // The giant logo slides in slightly from the right while the footer scrolls into view.
  useGSAP(
    () => {
      gsap.matchMedia().add(MOTION_OK, () => {
        gsap.from('[data-footer-name]', {
          xPercent: 8,
          ease: 'none',
          scrollTrigger: { trigger: rootRef.current, start: 'top bottom', end: 'bottom bottom', scrub: true },
        });
      });
    },
    { scope: rootRef }
  );

  return (
    <footer ref={rootRef} className="relative z-10 overflow-hidden bg-black pb-10 pt-8 text-paper">
      {/* The logo PNG has a black background; lighten blending drops it out. */}
      <img
        src={LOGO_SRC}
        alt=""
        aria-hidden="true"
        data-footer-name=""
        draggable="false"
        className="mx-auto mt-10 block h-auto w-[92vw] max-w-none select-none mix-blend-lighten sm:mt-16"
      />

      <div className="mt-12 grid gap-10 px-4 sm:px-8 md:mt-20 md:grid-cols-12 md:gap-6">
        <div className="md:col-span-3">
          <ContactBlock title={STUDIO.name} subtitle={STUDIO.location} phone={STUDIO.phone} email={STUDIO.email}>
            <p className="mt-4 font-mono text-xs uppercase text-paper/40">© {new Date().getFullYear()}</p>
          </ContactBlock>
        </div>
        {/* Hidden while CONTACT_PERSON is null in constant.js. */}
        {CONTACT_PERSON && (
          <div className="md:col-span-3">
            <ContactBlock
              title={CONTACT_PERSON.name}
              subtitle={CONTACT_PERSON.role}
              phone={CONTACT_PERSON.phone}
              email={CONTACT_PERSON.email}
            />
          </div>
        )}
        <nav className="flex flex-col items-start gap-5 md:col-span-2" aria-label="Social">
          {SOCIALS.map(link => (
            <a
              key={link.label}
              href={link.href}
              target="_blank"
              rel="noreferrer"
              aria-label={link.label}
              className="text-paper/70 transition-colors hover:text-paper flex items-center justify-start gap-2 text-xs"
            >
              {/* Mask lets the single-colour SVG take the link's text colour. */}
              <span
                aria-hidden="true"
                className="block size-6 bg-current"
                style={{ mask: `url("${link.icon}") center / contain no-repeat` }}
              />
              {link.label}
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
}
