const pad = n => String(n).padStart(2, '0');

// One photo in the catalogue grid, with its number and name underneath.
// data-speed and data-parallax-img are picked up by the parallax in Catalogue.
export default function CatalogueItem({ image, index, slot }) {
  return (
    <li data-speed={slot.speed} className={`${slot.mobile} ${slot.place} ${slot.shift}`}>
      <figure>
        <div className={`${slot.aspect} overflow-hidden bg-black/5`}>
          <img
            src={image.src}
            alt={image.alt ?? ''}
            loading="lazy"
            decoding="async"
            data-parallax-img=""
            // Hover zoom uses the CSS scale property, so it doesn't fight GSAP's transform.
            className="h-full w-full object-cover transition-[scale] duration-700 ease-out hover:scale-[1.03]"
          />
        </div>
        <figcaption className="mt-1.5 flex justify-between gap-3 font-mono text-[11px] lowercase text-black/70">
          <span>{pad(index + 1)}</span>
          <span className="truncate">{image.alt}</span>
        </figcaption>
      </figure>
    </li>
  );
}
