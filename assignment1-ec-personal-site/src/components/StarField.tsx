import { Canvas } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import type { Points, PointsMaterial } from 'three';
import { useFrame } from "@react-three/fiber";
import { CanvasTexture } from 'three';


const COUNT = 4000;

const makeCircle = () => {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d')!
  // Radial gradient: white center fading to transparent edge = soft glowing dot
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255, 255, 255, 1)')
  g.addColorStop(0.2, 'rgba(190, 220, 255, 0.9)')
  g.addColorStop(0.5, 'rgba(90, 150, 255, 0.3)')
  g.addColorStop(1, 'rgba(60, 120, 255, 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  return new CanvasTexture(c)
}

const mouse = { x: 0, y: 0 }
window.addEventListener('mousemove', (e) => {
  mouse.x = (e.clientX / window.innerWidth) * 2 - 1   
  mouse.y = -(e.clientY / window.innerHeight) * 2 + 1 
})

export const Stars = () => {
  const ref = useRef<Points>(null);
  const circle = useMemo(makeCircle, []); //build it once

  const positions = useMemo(() => {
    const arr = new Float32Array(COUNT * 3);
    for (let i = 0; i < arr.length; i++) arr[i] = (Math.random() - 0.5) * 20;
    return arr;
  }, []);

  useFrame(({ camera }, delta) => {
    const t = 1 - Math.exp(-7 * delta)

    // 0 at top of page, 1 after scrolling one screen height (clamped so we never fly past every star)
    const scroll = Math.min(window.scrollY / window.innerHeight, 1)

    ref.current!.rotation.y += delta * 0.03

    // mouse follow
    camera.position.x += (mouse.x * 0.5 - camera.position.x) * t
    camera.position.y += (mouse.y * 0.5 - camera.position.y) * t

    // scroll flies camera forward (z 5 -> -3), stars stream out to the sides
    camera.position.z += (5 - scroll * 8 - camera.position.z) * t

    // look straight ahead, not at center (else camera flips once it passes z=0)
    camera.lookAt(0, 0, camera.position.z - 10)

    // dim stars as you scroll so text stays readable
    ;(ref.current!.material as PointsMaterial).opacity = 0.8 - scroll * 0.5
  })

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.06} map={circle} depthWrite={false} color="white" transparent opacity={0.8} />
    </points>
  );
};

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
