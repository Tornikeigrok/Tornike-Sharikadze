import { CanvasTexture } from 'three';

export const COUNT = 4000;
export const RADIUS = 0.35;   // attraction radius in screen units (1 = half screen height)
export const STRENGTH = 2.9;  // 0..1, how far toward the cursor a star at the center gets pulled

export const makeCircle = () => {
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

export const mouse = { x: 0, y: 0 }

export const DIAGRAM_MIN_WIDTH = 1200 // px; below this the hero text would overlap the diagram, so skip it
export const PACKETS = 36             // stars that travel along the links like requests
export const PACKET_SPEED = 0.12      // diagram widths per second

// System diagram, in units where the whole diagram is 1 wide (u: -0.5..0.5).
// [x, y, radius]
const NODES = {
  client: [-0.46, 0, 0.04],
  api:    [-0.22, 0, 0.055],
  cache:  [-0.22, 0.2, 0.035],   // redis / rate limiting
  queue:  [0, 0, 0.045],
  w1:     [0.22, 0.17, 0.035],
  w2:     [0.22, 0, 0.035],
  w3:     [0.22, -0.17, 0.035],
  db:     [0.46, 0, 0.06],
} as const
type Node = keyof typeof NODES

const LINKS: [Node, Node][] = [
  ['client', 'api'], ['api', 'cache'], ['api', 'queue'],
  ['queue', 'w1'], ['queue', 'w2'], ['queue', 'w3'],
  ['w1', 'db'], ['w2', 'db'], ['w3', 'db'],
]

const ROUTES: Node[][] = [
  ['client', 'api', 'queue', 'w1', 'db'],
  ['client', 'api', 'queue', 'w2', 'db'],
  ['client', 'api', 'queue', 'w3', 'db'],
  ['api', 'cache'],
]


export const buildDiagram = () => {
  const pts: number[] = []
  for (const [x, y, r] of Object.values(NODES)) {
    const ring = Math.round((2 * Math.PI * r) / 0.011)
    for (let i = 0; i < ring; i++) {
      const a = (i / ring) * Math.PI * 2
      pts.push(x + Math.cos(a) * r, y + Math.sin(a) * r)
    }
    for (let i = 0; i < ring * 0.3; i++) {
      const a = Math.random() * Math.PI * 2
      const d = Math.sqrt(Math.random()) * r * 0.6
      pts.push(x + Math.cos(a) * d, y + Math.sin(a) * d)
    }
  }
  for (const [a, b] of LINKS) {
    const [ax, ay, ar] = NODES[a]
    const [bx, by, br] = NODES[b]
    const len = Math.hypot(bx - ax, by - ay)
    // start and end at the rings, not the centers
    for (let s = ar + 0.012; s < len - br - 0.006; s += 0.02) {
      pts.push(ax + ((bx - ax) * s) / len, ay + ((by - ay) * s) / len)
    }
  }
  return new Float32Array(pts)
}

// route polylines with their total length, for placing packets along them
export const routes = ROUTES.map((names) => {
  const pts = names.map((n) => NODES[n])
  let len = 0
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
  return { pts, len }
})

// point at fraction t (0..1) along a route, written into out
export const pointOnRoute = (route: (typeof routes)[number], t: number, out: { x: number; y: number }) => {
  let d = t * route.len
  for (let i = 1; i < route.pts.length; i++) {
    const [ax, ay] = route.pts[i - 1]
    const [bx, by] = route.pts[i]
    const seg = Math.hypot(bx - ax, by - ay)
    if (d <= seg || i === route.pts.length - 1) {
      const f = Math.min(d / seg, 1)
      out.x = ax + (bx - ax) * f
      out.y = ay + (by - ay) * f
      return
    }
    d -= seg
  }
}
