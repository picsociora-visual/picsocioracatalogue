import instagramIcon from "../assets/svg/instagram.svg";
import tiktokIcon from "../assets/svg/tik-tok.svg";
import whatsappIcon from "../assets/svg/whatsapp.svg";

// Logo in public/.
export const LOGO_SRC = `${import.meta.env.BASE_URL}picsociora.webp`;

export const STUDIO = {
  phone: "+62 815-5467-3064",
  email: "picsociora@gmail.com",
};

export const SOCIALS = [
  { label: "Instagram", href: "https://www.instagram.com/picsociora/", icon: instagramIcon },
  { label: "TikTok", href: "https://www.tiktok.com/@picsociora/", icon: tiktokIcon },
  { label: "WhatsApp", href: "https://wa.me/6281554673064", icon: whatsappIcon },
];
