// Where each catalogue photo sits. Both patterns repeat; Tailwind needs the
// class names written out in full, so they live here as literal strings.

// Desktop: a 12-column grid, repeated every 9 photos (3 per row). Column starts
// leave deliberate empty space; margins stagger the rows.
// speed: how far (px) the photo drifts against the scroll while on screen. Mixing
// values makes neighbours move at different rates, for depth.
export const DESKTOP_LAYOUT = [
  { place: 'md:col-start-1 md:col-span-3', shift: 'md:mt-0', aspect: 'aspect-[4/5]', speed: 30 },
  { place: 'md:col-start-5 md:col-span-2', shift: 'md:mt-0', aspect: 'aspect-square', speed: -20 },
  { place: 'md:col-start-9 md:col-span-4', shift: 'md:mt-28', aspect: 'aspect-[3/2]', speed: 60 },
  { place: 'md:col-start-2 md:col-span-4', shift: 'md:-mt-6', aspect: 'aspect-[3/4]', speed: -40 },
  { place: 'md:col-start-7 md:col-span-2', shift: 'md:mt-36', aspect: 'aspect-[4/5]', speed: 45 },
  { place: 'md:col-start-10 md:col-span-3', shift: 'md:mt-10', aspect: 'aspect-square', speed: 15 },
  { place: 'md:col-start-1 md:col-span-2', shift: 'md:mt-16', aspect: 'aspect-square', speed: -30 },
  { place: 'md:col-start-4 md:col-span-5', shift: 'md:mt-0', aspect: 'aspect-[3/2]', speed: 25 },
  { place: 'md:col-start-10 md:col-span-2', shift: 'md:mt-44', aspect: 'aspect-[2/3]', speed: 70 },
];

// Phone: a 6-column grid, repeated every 4 photos: one full width, a staggered
// pair, then one set in from the left. Desktop classes above override these.
export const MOBILE_LAYOUT = ['col-span-6', 'col-span-3', 'col-span-3 mt-16', 'col-span-4 col-start-2'];

export const slotFor = index => ({
  ...DESKTOP_LAYOUT[index % DESKTOP_LAYOUT.length],
  mobile: MOBILE_LAYOUT[index % MOBILE_LAYOUT.length],
});
