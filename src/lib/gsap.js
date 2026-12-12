// One place to register GSAP plugins, so every component gets the same setup.
import gsap from 'gsap';
import { CustomEase } from 'gsap/CustomEase';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger, ScrambleTextPlugin, CustomEase, useGSAP);

// Strong ease-in-out used by the hero's photo reveal.
CustomEase.create('reveal', '0.76, 0, 0.24, 1');

// Parallax only runs for people who haven't asked for reduced motion.
export const MOTION_OK = '(prefers-reduced-motion: no-preference)';

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Characters the text-scramble effect cycles through.
export const SCRAMBLE_CHARS = 'PICSORA0123456789/—_';

export { gsap, ScrollTrigger, useGSAP };
