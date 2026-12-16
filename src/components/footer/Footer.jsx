import footerImage from '../../assets/footer.webp';
import { SOCIALS, STUDIO } from '../../constant/constant';
import ContactBlock from './ContactBlock';

export default function Footer() {
  return (
    <footer
      className="relative isolate flex min-h-screen flex-col justify-end overflow-hidden px-4 pb-8 pt-20 text-paper sm:px-8 sm:pb-10"
    >
      <img
        src={footerImage}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        className="absolute inset-0 block size-full object-cover object-[32%_center] sm:object-center"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent"
      />
      <div className="relative z-10 mt-auto grid w-full grid-cols-2 items-end gap-6 md:grid-cols-12 md:gap-6">
        <div className="min-w-0 md:col-span-3">
          <ContactBlock phone={STUDIO.phone} email={STUDIO.email}>
            <p className="mt-4 font-mono text-xs uppercase text-paper/40">© {new Date().getFullYear()}</p>
          </ContactBlock>
        </div>
        <nav className="col-span-1 flex flex-wrap items-center justify-end gap-3 md:col-span-2 md:col-start-11" aria-label="Social">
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
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
}
