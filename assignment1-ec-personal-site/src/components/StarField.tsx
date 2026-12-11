import { Canvas } from "@react-three/fiber";
import { mouse } from '../constants/stars';
import { Stars } from "./Stars";


window.addEventListener('mousemove', (e) => {
  mouse.x = (e.clientX / window.innerWidth) * 2 - 1
  mouse.y = -(e.clientY / window.innerHeight) * 2 + 1
});

export const StarField = () => {
  return (
    // fixed = stays on screen while page scrolls; the camera does the moving
    <div className="pointer-events-none fixed inset-0 -z-10">
      <Canvas style={{ pointerEvents: 'none' }} camera={{ position: [0, 0, 5], fov: 60 }}>
        <Stars />
      </Canvas>
    </div>
  );
}; 
