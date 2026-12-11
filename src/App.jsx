import { catalogue, list } from './assets/index.js';
import Catalogue from './components/catalogue/Catalogue';
import Footer from './components/footer/Footer';
import Hero from './components/hero/Hero';
import BackgroundLogo from './components/layout/BackgroundLogo';
import SiteHeader from './components/layout/SiteHeader';
import { useSmoothScroll } from './hooks/useSmoothScroll';

// Every photo for the catalogue, highlights (a–f) first.
const allImages = [...list, ...catalogue];

function App() {
  useSmoothScroll();

  return (
    <div className="relative min-h-screen w-full bg-black font-sans text-white">
      <SiteHeader />
      <BackgroundLogo />

      <main className="relative z-10">
        <Hero />
        <Catalogue images={allImages} />
      </main>

      <Footer />
    </div>
  );
}

export default App;
