import { useEffect, useId, useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';

import { HEADER_CONTENT } from './content';
import { playIntro, scramble } from './HeaderAnimations';
import { TOGGLE_LABELS, useAboutMenu } from './useAboutMenu';
import './Header.css';

const FONT_HREF = 'https://fonts.googleapis.com/css2?family=Special+Gothic:wght@700&display=swap';

/** Adds the Special Gothic stylesheet once, unless the page already links it. */
function useHeaderFont() {
  useEffect(() => {
    if (document.querySelector(`link[href="${FONT_HREF}"]`)) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = FONT_HREF;
    document.head.append(link);
  }, []);
}

/** "WIB 18:34", refreshed every 10 seconds. */
function useClock({ prefix, timeZone }) {
  const [time, setTime] = useState(() => formatTime(timeZone));
  useEffect(() => {
    const id = setInterval(() => setTime(formatTime(timeZone)), 10_000);
    return () => clearInterval(id);
  }, [timeZone]);
  return `${prefix} ${time}`;
}

const formatTime = timeZone =>
  new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone }).format(new Date());

const isCurrentPath = href =>
  typeof window !== 'undefined' &&
  new URL(href, window.location.href).pathname === window.location.pathname;

/**
 * Site header after studioloum.com: a fixed, blend-mode top bar (wordmark and
 * three scrambled lines) plus the floating bottom menu whose About item opens
 * a panel inside the same pill.
 *
 * `content` overrides any key of HEADER_CONTENT (see content.js); `about` is
 * merged one level deep. Lines and labels are set once on mount: GSAP rewrites
 * their text, so change them by remounting the Header (e.g. with a `key`).
 */
export default function Header({ content }) {
  const c = {
    ...HEADER_CONTENT,
    ...content,
    about: { ...HEADER_CONTENT.about, ...content?.about },
  };
  const { about, scrambleChars: chars } = c;

  const brandRef = useRef(null);
  const lineRefs = useRef([]);
  const navRef = useRef(null);
  const shellRef = useRef(null);
  const panelRef = useRef(null);
  const toggleRef = useRef(null);
  const toggleLabelRef = useRef(null);
  const panelId = useId();

  useHeaderFont();
  const clock = useClock(c.clock);
  const menu = useAboutMenu({ navRef, shellRef, panelRef, toggleRef, toggleLabelRef, chars });
  const indexIsCurrent = c.indexLink.current ?? isCurrentPath(c.indexLink.href);

  useGSAP(() => {
    playIntro({
      brand: brandRef.current,
      nav: navRef.current,
      lines: c.lines.map((text, i) => ({ el: lineRefs.current[i], text })),
      chars,
    });
  }, []);

  const scrambleLabel = (event, text) =>
    scramble(event.currentTarget.querySelector('span'), text, { chars });

  const onIndexClick = event => {
    if (!indexIsCurrent) return;
    event.preventDefault();
    menu.close();
  };

  return (
    <>
      <header className="site-header-font pointer-events-none fixed inset-x-0 top-0 z-40 grid grid-cols-12 gap-4 px-4 pt-3 text-sm uppercase text-white mix-blend-exclusion">
        <a ref={brandRef} href={c.brandHref} className="pointer-events-auto col-span-4 md:col-span-3">
          {c.brand}
        </a>
        <div className="col-span-8 col-start-5 text-right text-xs md:col-span-6 md:col-start-7 md:text-sm">
          {c.lines.map((line, i) => (
            <p
              key={line}
              ref={el => {
                lineRefs.current[i] = el;
              }}
              className="min-h-[1lh] leading-[0.85]"
            >
              {line}
            </p>
          ))}
        </div>
      </header>

      <nav
        ref={navRef}
        aria-label="Main"
        className="site-header-font pointer-events-none fixed inset-x-0 bottom-4 z-[55] flex justify-center px-4"
      >
        <div
          ref={shellRef}
          data-open={menu.open || undefined}
          className="menu-shell pointer-events-auto relative flex max-w-full flex-col overflow-hidden rounded-[14px]"
        >
          {/* `hidden` is only set here on mount; useAboutMenu switches it. */}
          <section
            ref={panelRef}
            id={panelId}
            hidden
            aria-label={TOGGLE_LABELS.closed}
            className="w-[min(30rem,calc(100vw-2rem))] px-4 pt-4 pb-2"
          >
            <div data-menu-item className="flex justify-between text-[10px] uppercase text-neutral-400">
              <span>{about.eyebrow}</span>
              <span>{about.mark}</span>
            </div>
            <p data-menu-item className="mt-6 text-sm leading-[0.85]">
              {about.description}
            </p>
            <dl className="mt-6 grid grid-cols-3 content-start gap-x-4 gap-y-4 border-t border-neutral-950/10 pt-3 text-[10px] leading-[0.85] uppercase">
              <div data-menu-item className="col-span-2 row-span-2">
                <dt className="text-neutral-400">Services</dt>
                <dd className="mt-1.5 space-y-1">
                  {about.services.map(service => (
                    <span key={service} className="block">
                      {service}
                    </span>
                  ))}
                </dd>
              </div>
              <div data-menu-item>
                <dt className="text-neutral-400">Based in</dt>
                <dd className="mt-1.5">{about.basedIn}</dd>
              </div>
              <div data-menu-item>
                <dt className="text-neutral-400">Contact</dt>
                <dd className="mt-1.5 space-y-1">
                  {about.contacts.map(({ label, href }) => (
                    <a
                      key={label}
                      href={href}
                      {...(href.startsWith('http') && { target: '_blank', rel: 'noopener' })}
                      className="block transition-colors duration-250 hover:text-neutral-400"
                    >
                      {label}
                    </a>
                  ))}
                </dd>
              </div>
            </dl>
            <p data-menu-item className="mt-6 flex justify-between text-[9px] uppercase text-neutral-400">
              <span>{about.footnote[0]}</span>
              <span>{about.footnote[1]}</span>
            </p>
          </section>

          <div className="flex items-center justify-between gap-5 px-4.5 py-4 text-[12px] whitespace-nowrap uppercase md:gap-6 md:px-4 md:py-3.5 md:text-[11px]">
            <ul className="flex shrink-0 items-center gap-4 md:gap-5">
              <li>
                <a
                  href={c.indexLink.href}
                  aria-current={indexIsCurrent ? 'page' : undefined}
                  className="menu-item"
                  onClick={onIndexClick}
                  onPointerEnter={event => scrambleLabel(event, c.indexLink.label)}
                >
                  <sup>01</sup>
                  <span>{c.indexLink.label}</span>
                </a>
              </li>
              <li>
                <button
                  ref={toggleRef}
                  type="button"
                  aria-expanded={menu.open}
                  aria-controls={panelId}
                  className="menu-item"
                  onClick={menu.toggle}
                  onPointerEnter={event => scrambleLabel(event, menu.toggleLabel())}
                >
                  <sup>02</sup>
                  <span ref={toggleLabelRef}>{TOGGLE_LABELS.closed}</span>
                </button>
              </li>
              <li>
                <a
                  href={c.contactLink.href}
                  className="menu-item"
                  onPointerEnter={event => scrambleLabel(event, c.contactLink.label)}
                >
                  <sup>03</sup>
                  <span>{c.contactLink.label}</span>
                </a>
              </li>
            </ul>
            <span className="shrink-0 text-neutral-400 tabular-nums">{clock}</span>
          </div>
        </div>
      </nav>
    </>
  );
}
