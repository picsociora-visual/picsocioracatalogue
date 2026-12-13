// Where each catalogue photo sits. Both patterns repeat; Tailwind needs the
// class names written out in full, so they live here as literal strings.

// Desktop: a 12-column grid, repeated every 9 photos (3 per row). Column starts
// leave deliberate empty space; margins stagger the rows.
// speed: how far (px) the photo drifts against the scroll while on screen. Mixing
// values makes neighbours move at different rates, for depth.
export const DESKTOP_LAYOUT = [
  { column: 1, shift: 'md:mt-0', aspect: 'aspect-[4/5]', speed: 30 },
  { column: 5, shift: 'md:mt-0', aspect: 'aspect-square', speed: -20 },
  { column: 9, shift: 'md:mt-28', aspect: 'aspect-[3/2]', speed: 60 },
  { column: 2, shift: 'md:-mt-6', aspect: 'aspect-[3/4]', speed: -40 },
  { column: 7, shift: 'md:mt-36', aspect: 'aspect-[4/5]', speed: 45 },
  { column: 10, shift: 'md:mt-10', aspect: 'aspect-square', speed: 15 },
  { column: 1, shift: 'md:mt-16', aspect: 'aspect-square', speed: -30 },
  { column: 4, shift: 'md:mt-0', aspect: 'aspect-[3/2]', speed: 25 },
  { column: 10, shift: 'md:mt-44', aspect: 'aspect-[2/3]', speed: 70 },
];

const DESKTOP_START_CLASSES = [
  'md:col-start-1', 'md:col-start-2', 'md:col-start-3', 'md:col-start-4',
  'md:col-start-5', 'md:col-start-6', 'md:col-start-7', 'md:col-start-8',
  'md:col-start-9', 'md:col-start-10', 'md:col-start-11',
];
// Mobile rhythm: one wide image, a staggered pair, then one inset image.
export const MOBILE_LAYOUT = [
  'col-span-6',
  'col-span-3',
  'col-span-3 mt-16',
  'col-span-4 col-start-2',
];

export const slotFor = (index, category) => {
  const desktopSpan = category === 'group' ? 5 : category === 'closeup' ? 2 : 3;
  const layout = DESKTOP_LAYOUT[index % DESKTOP_LAYOUT.length];
  const start = Math.min(layout.column, 13 - desktopSpan);

  return {
    ...layout,
    place: DESKTOP_START_CLASSES[start - 1],
    mobile: MOBILE_LAYOUT[index % MOBILE_LAYOUT.length],
  };
};
