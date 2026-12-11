import { useRef } from 'react';

import { CONTACT_PERSON, SOCIALS, STUDIO } from '../../constant/constant';
import { gsap, MOTION_OK, useGSAP } from '../../lib/gsap';
import ContactBlock from './ContactBlock';

export default function Footer() {
  const rootRef = useRef(null);

  // The giant name slides in slightly from the right while the footer scrolls into view.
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
    <footer ref={rootRef} className="relative z-10 overflow-hidden bg-[#1a1c20] pb-10 pt-8 text-paper">
      <div className="flex items-start justify-between gap-6 px-4 text-sm sm:px-8">
        <nav className="flex gap-10 sm:gap-14" aria-label="Social">
          {SOCIALS.map(link => (
            <a key={link.label} href={link.href} className="transition-opacity hover:opacity-60">
              {link.label}
            </a>
          ))}
        </nav>
        <p>{STUDIO.tagline}</p>
      </div>

      <p
        aria-hidden="true"
        data-footer-name=""
        className="-ml-[1.5vw] mt-10 select-none whitespace-nowrap text-[25.5vw] leading-[0.9] tracking-tight sm:mt-16"
      >
        {STUDIO.name}
      </p>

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
        <p className="text-2xl leading-tight md:col-span-6 md:col-start-7 md:max-w-xl">{STUDIO.statement}</p>
      </div>
    </footer>
  );
}
