import { SOCIALS, STUDIO } from '../../constant/constant';

// Default copy for the Header. Every key can be overridden through the
// Header's `content` prop. Values in [ brackets ] are placeholders.

const instagram = SOCIALS.find(social => social.label === 'Instagram');
const whatsapp = SOCIALS.find(social => social.label === 'WhatsApp');

export const HEADER_CONTENT = {
  brand: STUDIO.name,
  brandHref: '/',

  // Right-hand lines of the top bar, scrambled in on load.
  lines: [STUDIO.statement, STUDIO.tagline, `${STUDIO.location} → Indonesia`],

  // Bottom menu. The About toggle always sits second, as on the reference.
  indexLink: { label: 'Index', href: '/' },
  contactLink: { label: 'Contact', href: `mailto:${STUDIO.email}` },

  // Clock at the end of the menu bar.
  clock: { prefix: 'WIB', timeZone: 'Asia/Jakarta' },

  // About panel.
  about: {
    eyebrow: '(About) — Studio file',
    mark: `${STUDIO.name}®`,
    description: `${STUDIO.name} is a photography studio in ${STUDIO.location}. [ One or two sentences about how the studio works. ]`,
    services: ['[ Service one ]', '[ Service two ]', '[ Service three ]', '[ Service four ]'],
    basedIn: `${STUDIO.location} → Indonesia`,
    contacts: [
      { label: 'Email', href: `mailto:${STUDIO.email}` },
      instagram && { label: 'Instagram', href: instagram.href },
      whatsapp && { label: 'WhatsApp', href: whatsapp.href },
    ].filter(Boolean),
    footnote: [`© ${new Date().getFullYear()} ${STUDIO.name}`, 'All rights reserved'],
  },

  // Characters the scramble effect cycles through.
  scrambleChars: 'PICSORA0123456789/—_',
};
