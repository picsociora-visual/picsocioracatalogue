import Label from './Label';

// Top bar of bracketed labels, then the title block with side notes.
export default function CatalogueHeader({ year, count }) {
  return (
    <>
      <div className="flex items-center justify-between gap-4 font-mono text-[11px] uppercase tracking-wider sm:text-xs">
        <Label>Catalogue</Label>
        <span className="hidden sm:inline">
          <Label>PicSociora&nbsp;&nbsp;Photography</Label>
        </span>
        <Label>{year}</Label>
      </div>

      <div data-catalogue-title="" className="mt-14 grid grid-cols-1 items-end gap-6 sm:mt-24 md:grid-cols-12">
        <p className="hidden font-mono text-xs uppercase leading-snug md:col-span-3 md:block">
          Curated
          <br />
          collections
        </p>
        <h2 className="text-center md:col-span-6">
          <span className="block font-mono text-xl italic sm:text-3xl">PicSociora</span>
          <span className="block whitespace-nowrap text-[2.4rem] leading-none tracking-tight sm:text-7xl">
            Image Catalogue
          </span>
          <span className="mt-1 block text-[2.4rem] leading-none tracking-tight sm:text-7xl">—{year}</span>
        </h2>
        <p className="hidden text-right font-mono text-xs uppercase leading-snug md:col-span-3 md:block">
          {count} frames
          <br />
          by &amp; for real people
        </p>
        {/* On phones the side notes collapse into one line under the title. */}
        <p className="flex justify-between font-mono text-[11px] uppercase md:hidden">
          <span>Curated collections</span>
          <span>{count} frames</span>
        </p>
      </div>
    </>
  );
}
