import { LOGO_SRC } from '../../constant/constant';

// Fixed logo in the top-left corner. The difference blend keeps the white logo
// visible over both the dark hero/footer and the light catalogue.
export default function SiteHeader() {
  return (
    <header className="fixed left-0 top-0 z-30 p-4 mix-blend-difference sm:p-6">
      <img src={LOGO_SRC} alt="PicSociora" data-brand="" className="h-10 w-auto sm:h-7" />
    </header>
  );
}
