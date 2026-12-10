import { useRef, useMemo } from "react";
import { makeCircle, mouse, pulse, COUNT, RADIUS, STRENGTH } from '../constants/stars';
import type { Points, PointsMaterial } from 'three';
import { useFrame } from "@react-three/fiber";
import { Matrix4, Vector3 } from 'three';


export const Stars = () => {
  const ref = useRef<Points>(null);
  const circle = useMemo(makeCircle, []); //build it once

  const positions = useMemo(() => {
    const arr = new Float32Array(COUNT * 3);
    for (let i = 0; i < arr.length; i++) arr[i] = (Math.random() - 0.5) * 20;
    return arr;
  }, []);

  const base = useMemo(() => positions.slice(), [positions]);
  const v = useMemo(() => new Vector3(), []);
  const inv = useMemo(() => new Matrix4(), []);
  const home = useMemo(() => new Vector3(), []);
  const fx = useMemo(() => ({ warp: 0, travel: 0 }), []); // smoothed warp amount, total distance flown
  useFrame(({ camera, size }, delta) => {
    const t = 1 - Math.exp(-7 * delta)
    const pull = 1 - Math.exp(-4 * delta) // how fast stars drift to/from cursor

    // 0 at top of page, 1 after scrolling one screen height (clamped so we never fly past every star)
    const scroll = Math.min(window.scrollY / window.innerHeight, 1)

    const pts = ref.current!
    pts.rotation.y += delta * 0.03

    // scroll flies camera forward (z 5 -> -3), stars stream out to the sides
    camera.position.z += (5 - scroll * 8 - camera.position.z) * t
    camera.updateMatrixWorld()
    pts.updateMatrixWorld()
    inv.copy(pts.matrixWorld).invert()

    // attraction: stars near the cursor (in screen space) get pulled toward it
    const aspect = size.width / size.height

    // load test: warp toward the camera
    fx.warp += (pulse.load - fx.warp) * (1 - Math.exp(-2 * delta))
    fx.travel += delta * fx.warp * 9
    const back = camera.position.z - 20 // stars live in world z [back, back + 30); ones flying past the camera wrap to the back

    for (let i = 0; i < COUNT * 3; i += 3) {
      home.set(base[i], base[i + 1], base[i + 2]).applyMatrix4(pts.matrixWorld)
      if (fx.travel) home.z = back + ((((home.z + fx.travel - back) % 30) + 30) % 30)
      v.copy(home).project(camera)
      const dx = (mouse.x - v.x) * aspect
      const dy = mouse.y - v.y
      const d = Math.hypot(dx, dy)
      if (v.z < 1 && d < RADIUS) {
        const f = STRENGTH * (1 - d / RADIUS) ** 2 // falloff: strong near cursor, 0 at edge
        v.x += (dx / aspect) * f
        v.y += dy * f
        v.unproject(camera).applyMatrix4(inv) // back to the star's local space
      } else {
        v.copy(home).applyMatrix4(inv)
      }
      if (Math.abs(v.z - positions[i + 2]) > 8) {
        // just wrapped around: jump there instead of gliding back through the whole field
        positions[i] = v.x
        positions[i + 1] = v.y
        positions[i + 2] = v.z
      }
      positions[i] += (v.x - positions[i]) * pull
      positions[i + 1] += (v.y - positions[i + 1]) * pull
      positions[i + 2] += (v.z - positions[i + 2]) * pull
    }
    pts.geometry.attributes.position.needsUpdate = true

    // look straight ahead, not at center (else camera flips once it passes z=0)
    camera.lookAt(0, 0, camera.position.z - 10)

    // dim stars as you scroll so text stays readable
    const mat = ref.current!.material as PointsMaterial
    mat.opacity = 0.8 - scroll * 0.5
    mat.size = 0.06 * (1 + fx.warp * 0.8)
    // white -> icy blue while warping
    mat.color.setRGB(1 - fx.warp * 0.45, 1 - fx.warp * 0.2, 1)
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
