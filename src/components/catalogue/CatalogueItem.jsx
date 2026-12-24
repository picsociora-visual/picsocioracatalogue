const pad = n => String(n).padStart(2, '0');

const categorySize = {
  group: 'md:col-span-5',
  reg: 'md:col-span-3',
  closeup: 'md:col-span-2',
};

// One photo in the catalogue grid, with its number and name underneath.
// data-speed and data-parallax-img are picked up by the parallax in Catalogue.
export default function CatalogueItem({ image, index, slot }) {
  return (
    <li
      data-speed={slot.speed}
      className={`${slot.mobile} ${slot.place} ${slot.shift} ${categorySize[image.category] ?? categorySize.reg}`}
    >
      <figure>
        <div className={`overflow-hidden bg-black/5 ${slot.aspect}`}>
          <img
            src={image.src}
            alt={image.title ?? image.alt ?? ''}
            loading="lazy"
            decoding="async"
            className="block h-full w-full object-cover"
          />
        </div>
        <figcaption className="mt-1.5 flex justify-between gap-3 font-mono text-[11px] uppercase text-black/70">
          <span>{pad(index + 1)}</span>
          <span className="truncate">{image.alt}</span>
        </figcaption>
        {(image.location || image.date || image.description) && (
          <div className="mt-1 grid gap-1 font-mono text-[10px] uppercase text-black/55">
            {(image.location || image.date) && (
              <span>{[image.location, image.date].filter(Boolean).join(' / ')}</span>
            )}
            {image.description && <p className="font-sans text-xs normal-case leading-relaxed text-black/70">{image.description}</p>}
          </div>
        )}
      </figure>
    </li>
  );
}
