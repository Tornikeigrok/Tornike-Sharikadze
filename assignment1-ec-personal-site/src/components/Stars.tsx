import { useRef, useMemo } from "react";
import {
  makeCircle,
  mouse,
  COUNT,
  RADIUS,
  STRENGTH,
  DIAGRAM_MIN_WIDTH,
  PACKETS,
  PACKET_SPEED,
  buildDiagram,
  routes,
  pointOnRoute
} from '../constants/stars';
import type { Points, PointsMaterial } from 'three';
import { useFrame } from "@react-three/fiber";
import { MathUtils, Matrix4, Vector3 } from 'three';

const HALF_H = 5 * Math.tan(MathUtils.degToRad(30)) // half view height at z=0 from the camera's start (z=5, fov 60)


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
  const target = useMemo(() => new Vector3(), []);

  const diagram = useMemo(buildDiagram, []);
  const staticCount = diagram.length / 2;
  const used = staticCount + PACKETS;
  const stagger = useMemo(() => Float32Array.from({ length: used }, Math.random), [used]);
  const p = useMemo(() => ({ x: 0, y: 0 }), []);

  useFrame(({ camera, size, clock }, delta) => {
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

    // diagram: assembles ~0.5s after load, holds at the top, breaks apart over the first 30% of a screen of scroll
    const time = clock.elapsedTime
    const gather = MathUtils.clamp((time - 0.5) / 1.5, 0, 1)
    const form = size.width >= DIAGRAM_MIN_WIDTH ? gather * (1 - MathUtils.smoothstep(scroll, 0, 0.3)) : 0
    const diagW = 0.75 * HALF_H * aspect  // diagram spans ~37% of the screen width...
    const diagX = 0.5 * HALF_H * aspect   // ...centered in the right half, clear of the hero copy

    for (let i = 0; i < COUNT * 3; i += 3) {
      home.set(base[i], base[i + 1], base[i + 2])
      const k = i / 3
      if (k < used && form > 0) {
        if (k < staticCount) {
          p.x = diagram[2 * k]
          p.y = diagram[2 * k + 1]
        } else {
          // packet: loops along its route forever, each with its own head start
          const j = k - staticCount
          const route = routes[j % routes.length]
          pointOnRoute(route, (time * PACKET_SPEED / route.len + stagger[k]) % 1, p)
        }
        // staggered so the diagram fills in gradually instead of all at once
        const f = MathUtils.smoothstep(form * 1.5 - stagger[k] * 0.5, 0, 1)
        target.set(diagX + p.x * diagW, p.y * diagW, 0).applyMatrix4(inv) // world -> star's local space
        home.lerp(target, f)
      }

      v.copy(home).applyMatrix4(pts.matrixWorld).project(camera)
      const dx = (mouse.x - v.x) * aspect
      const dy = mouse.y - v.y
      const d = Math.hypot(dx, dy)
      if (v.z < 1 && d < RADIUS) {
        const f = STRENGTH * (1 - d / RADIUS) ** 2 // falloff: strong near cursor, 0 at edge
        v.x += (dx / aspect) * f
        v.y += dy * f
        v.unproject(camera).applyMatrix4(inv) // back to the star's local space
      } else {
        v.copy(home)
      }
      positions[i] += (v.x - positions[i]) * pull
      positions[i + 1] += (v.y - positions[i + 1]) * pull
      positions[i + 2] += (v.z - positions[i + 2]) * pull
    }
    pts.geometry.attributes.position.needsUpdate = true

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
