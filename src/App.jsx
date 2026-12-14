import { useState } from 'react';

import { catalogue, highlights } from './assets/index.js';
import Catalogue from './components/catalogue/Catalogue';
import Footer from './components/footer/Footer';
import Hero from './components/hero/Hero';
import SiteHeader from './components/layout/SiteHeader';
import Loader from './components/loader/Loader';
import { useSmoothScroll } from './hooks/useSmoothScroll';

// Every photo for the hero and catalogue, highlights first.
const allImages = [...highlights, ...catalogue];

function App() {
  useSmoothScroll();
  // The hero section element, once its grid is laid out; the Loader animates into it.
  const [hero, setHero] = useState(null);

  return (
    <div className="relative min-h-screen w-full bg-white font-sans text-neutral-950">
      <Loader images={highlights} hero={hero} />
      <SiteHeader />

      <main className="relative z-10">
        <Hero images={allImages} onReady={setHero} />
        <Catalogue images={allImages} featuredImages={highlights} />
      </main>

      <Footer />
    </div>
  );
}

export default App;
