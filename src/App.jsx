import OrbitImages from './components/OrbitImages';

import { list } from './assets/index.js';

function App() {
//   const imageModules = import.meta.glob('./assets/*.{png,jpg,jpeg,svg}', {
//   eager: true,
//   import: 'default',
// });

// Convert the object into an array of image URLs
// const imageList = Object.values(imageModules);
  return (
    <main className="bg-black flex items-center justify-center h-screen w-full">
     <section className="flex items-center justify-center">
    <p>Project</p> 
{list.map((item, index) => (
<OrbitImages
key={index}
  // images={item.src}
  shape="ellipse"
  radiusX={130}
  radiusY={30}
  rotation={-43}
  duration={7}
  itemSize={160}
  depth={0}
  showPath
  centerContent={<h2>{item.alt}</h2>}
  radius={160}
  itemRadius={14}
  shadow={0}
  hoverScale={1.03}
  hoverSpeed={0.2}
  pathDash={0}
  direction="normal"
  easing="linear"
  fill={false}
  alignToPath={false}
  draggable
  clickToFront
  paused={false}
  intro
/>
))}
      
    <p>Example</p>
    </section>  
    </main>
  )
}

export default App