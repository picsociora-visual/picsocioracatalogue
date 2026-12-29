import { useState } from 'react';

import { catalogue, highlights } from './assets/index.js';
import AdminDashboard from './components/admin/AdminDashboard';
import Catalogue from './components/catalogue/Catalogue';
import Footer from './components/footer/Footer';
import Hero from './components/hero/Hero';
import SiteHeader from './components/layout/SiteHeader';
import Loader from './components/loader/Loader';
import { useSmoothScroll } from './hooks/useSmoothScroll';

// Every photo for the hero and catalogue, highlights first.
const allImages = [...highlights, ...catalogue];

function Portfolio() {
  useSmoothScroll();
  // The hero section element, once its grid is laid out; the Loader animates into it.
  const [hero, setHero] = useState(null);

  return (
    <div className="relative min-h-svh w-full bg-white font-sans text-neutral-950">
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

function App() {
  const adminPath = window.location.pathname.replace(/\/+$/, '');
  const isAdminRoute =
    window.location.hostname === 'studio.picsociora.my.id' ||
    adminPath === '/studio' ||
    adminPath === '/admin';
  return isAdminRoute ? <AdminDashboard /> : <Portfolio />;
}

export default App;
