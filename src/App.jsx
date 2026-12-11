import OrbitImages from './components/OrbitImages';

import { list, catalogue } from './assets/index.js';

// Width / height. Photos are cropped (not stretched) to the chosen shape.
const RATIOS = [
  3 / 2, // landscape
  4 / 3, // landscape
  1, // square
  4 / 5, // portrait
  2 / 3, // portrait
];

// How far a photo may be nudged off its spot on the oval, in multiples of the photo size.
const SCATTER_X = 0.35;
const SCATTER_Y = 0.25;

const randomBetween = (min, max) => min + Math.random() * (max - min);

// Highlights (a–f) first, then everything else, each with a random shape and position.
// Chosen once per page load, so they stay put while the orbit spins.
const orbitImages = [...list, ...catalogue].map(image => ({
  ...image,
  ratio: RATIOS[Math.floor(Math.random() * RATIOS.length)],
  offset: { x: randomBetween(-SCATTER_X, SCATTER_X), y: randomBetween(-SCATTER_Y, SCATTER_Y) },
}));

// Page scroll (px) that spins the orbit one full lap.
const SCROLL_PER_TURN = 2000;

const LOGO_SRC = encodeURI('/Logo Bordir Skrip PicSociora.png');

function App() {
  return (
    <div className="relative min-h-screen w-full bg-black">
      <header className="fixed left-0 top-0 z-20 p-4 sm:p-6">
        <img src={LOGO_SRC} alt="PicSociora" className="h-10 w-auto sm:h-7" />
      </header>

      <img
        src={LOGO_SRC}
        alt=""
        aria-hidden="true"
        className="pointer-events-none fixed left-1/2 top-1/2 z-0 w-200 -translate-x-1/2 -translate-y-1/2 select-none opacity-50"
      />
      <main className="relative z-10">
        {/* Tall track so there is room to scroll; the orbit stays pinned while it spins. */}
        <section className="relative h-[400vh]">
          <div className="sticky top-0 flex h-screen w-full items-center justify-center overflow-hidden px-4">
            <OrbitImages
              images={orbitImages}
              radiusX={100}
              radiusY={50}
              rotation={-18}
              duration={40}
              itemSize={280}
              height="88vh"
              depth={0.7}
              hoverScale={1.04}
              hoverSpeed={1}
              scrollPerTurn={SCROLL_PER_TURN}
            />
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
