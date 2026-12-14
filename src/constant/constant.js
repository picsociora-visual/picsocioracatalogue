import instagramIcon from "../assets/svg/instagram.svg";
import tiktokIcon from "../assets/svg/tik-tok.svg";
import whatsappIcon from "../assets/svg/whatsapp.svg";

// Logo in public/ (spaces encoded for use in URLs).
export const LOGO_SRC = encodeURI(
  `${import.meta.env.BASE_URL}Logo Bordir Skrip PicSociora.png`,
);

// Studio details shown in the footer.
// Values in [ brackets ] are placeholders: replace them with the real details (no brackets).

export const STUDIO = {
  name: "PicSociora",
  tagline: "A Photography Studio.",
  location: "Batu, Malang",
  phone: "+62 815-5467-3064",
  email: "picsociora@gmail.com",
  statement: "Another Photo Experience",
};

// Contact person shown in the second footer column. null hides the column.
// To show it, replace null with the object below.
export const CONTACT_PERSON = null;
// const CONTACT_PERSON = {
//   name: "Kevin Rizkianto",
//   role: "Founder & Photographer",
//   phone: "+62 815-5467-3064",
//   email: "[ email@kevin ]",
// };

// Social icons shown beside the contact person in the footer.
export const SOCIALS = [
  { label: "Instagram", href: "https://www.instagram.com/picsociora/", icon: instagramIcon },
  { label: "TikTok", href: "https://www.tiktok.com/@picsociora/", icon: tiktokIcon },
  { label: "WhatsApp", href: "https://wa.me/6281554673064", icon: whatsappIcon },
];
