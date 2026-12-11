import { useEffect, useRef } from 'react'

// A patch of sky wired into a graph (each star linked to its nearest neighbours).
// Point at a star and Dijkstra searches outward from a star on the left edge: the explored tree glows in as a
// faint wavefront, then the shortest path is drawn as a constellation. With no pointer it picks its own targets.

type Star = { x: number; y: number; r: number; b: number }
type Edge = [to: number, len: number]

const K = 3 // neighbours per star
const EXPLORE_PER_SEC = 110 // stars settled per second by the search animation
const PATH_SEC = 0.7 // time to draw the final constellation
const FADE_SEC = 1.4 // explored tree fades out after the path is drawn
const IDLE_MS = 3000 // no pointer for this long = choose targets automatically

// small seeded PRNG so the sky looks the same on every visit
const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const buildSky = (w: number, h: number) => {
  const rand = rng(7)
  // jittered grid instead of pure random: still looks scattered, but no big empty patches anywhere
  const n = Math.min(320, Math.max(70, (w * h) / 1100))
  const cols = Math.max(1, Math.round(Math.sqrt((n * w) / Math.max(h, 1))))
  const rows = Math.max(1, Math.round(n / cols))
  const cw = (w - 16) / cols
  const ch = (h - 16) / rows
  const stars: Star[] = Array.from({ length: cols * rows }, (_, i) => ({
    x: 8 + ((i % cols) + rand()) * cw,
    y: 8 + (Math.floor(i / cols) + rand()) * ch,
    r: 0.5 + rand() * 1.1,
    b: 0.2 + rand() * 0.3,
  }))
  const adj: Edge[][] = stars.map(() => [])
  stars.forEach((s, i) => {
    stars
      .map((o, j): Edge => [j, Math.hypot(o.x - s.x, o.y - s.y)])
      .filter(([j]) => j !== i)
      .sort((a, b) => a[1] - b[1])
      .slice(0, K)
      .forEach(([j, d]) => {
        if (adj[i].some(([v]) => v === j)) return
        adj[i].push([j, d])
        adj[j].push([i, d])
      })
  })
  return { stars, adj }
}

// ponytail: O(n²) array-scan Dijkstra, fine for ~320 nodes; use a heap if the sky gets much bigger
const dijkstra = (adj: Edge[][], src: number, dst = -1) => {
  const n = adj.length
  const dist = new Array<number>(n).fill(Infinity)
  const prev = new Array<number>(n).fill(-1)
  const done = new Array<boolean>(n).fill(false)
  const order: number[] = []
  dist[src] = 0
  for (;;) {
    let u = -1
    for (let i = 0; i < n; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i
    if (u < 0) break
    done[u] = true
    order.push(u)
    if (u === dst) break
    for (const [v, d] of adj[u]) if (dist[u] + d < dist[v]) {
      dist[v] = dist[u] + d
      prev[v] = u
    }
  }
  return { order, prev }
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))

const SkyPath = () => {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const speed = reduce ? 1e6 : 1 // reduced motion: draw each result instantly

    let sky = buildSky(1, 1)
    let src = 0
    let reachable: number[] = []
    let run = { target: -1, order: [] as number[], rank: [] as number[], prev: [] as number[], path: [] as number[], start: 0 }
    let lastPointer = -Infinity
    let raf = 0

    const aim = (target: number) => {
      if (target === run.target) return
      const { order, prev } = dijkstra(sky.adj, src, target)
      const rank = new Array<number>(sky.stars.length).fill(Infinity)
      order.forEach((v, k) => (rank[v] = k))
      const path: number[] = []
      for (let v = target; v >= 0; v = prev[v]) path.unshift(v)
      run = { target, order, rank, prev, path, start: performance.now() }
    }

    const randomTarget = () => aim(reachable[Math.floor(Math.random() * reachable.length)])

    const resize = () => {
      const { width: w, height: h } = canvas.getBoundingClientRect()
      const dpr = devicePixelRatio || 1
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      sky = buildSky(w, h)
      // search always starts from the star closest to the left-middle edge, so paths can run the full width
      src = sky.stars.reduce((best, s, i, a) =>
        Math.hypot(s.x, s.y - h / 2) < Math.hypot(a[best].x, a[best].y - h / 2) ? i : best, 0)
      reachable = dijkstra(sky.adj, src).order.slice(1) // the kNN graph can have islands; only target what's connected
      run.target = -1
      randomTarget()
    }

    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect()
      const x = e.clientX - r.left
      const y = e.clientY - r.top
      lastPointer = performance.now()
      let best = reachable[0]
      for (const i of reachable) {
        const s = sky.stars[i]
        const b = sky.stars[best]
        if (Math.hypot(s.x - x, s.y - y) < Math.hypot(b.x - x, b.y - y)) best = i
      }
      aim(best)
    }

    const draw = (now: number) => {
      const { stars } = sky
      const { order, rank, prev, path, start } = run
      const t = ((now - start) / 1000) * speed
      const exploreEnd = order.length / EXPLORE_PER_SEC
      const explored = Math.min(order.length, Math.floor(t * EXPLORE_PER_SEC))
      const p = clamp01((t - exploreEnd) / PATH_SEC) * (path.length - 1) // how many path segments are drawn
      const tree = 1 - clamp01((t - exploreEnd - PATH_SEC) / FADE_SEC)

      if (!reduce && now - lastPointer > IDLE_MS && t > exploreEnd + PATH_SEC + FADE_SEC + 1.5) randomTarget()

      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.lineWidth = 0.6

      // the search wavefront: edges of the shortest-path tree as each star is settled
      ctx.strokeStyle = `rgba(255,255,255,${0.13 * tree})`
      ctx.beginPath()
      for (let k = 1; k < explored; k++) {
        const v = order[k]
        const u = stars[prev[v]]
        ctx.moveTo(u.x, u.y)
        ctx.lineTo(stars[v].x, stars[v].y)
      }
      ctx.stroke()

      for (let i = 0; i < stars.length; i++) {
        const s = stars[i]
        const lit = rank[i] < explored ? 0.35 * tree : 0
        ctx.fillStyle = `rgba(255,255,255,${s.b + lit})`
        ctx.beginPath()
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2)
        ctx.fill()
      }

      if (p <= 0) return
      // the constellation itself
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'
      ctx.lineWidth = 0.9
      ctx.beginPath()
      ctx.moveTo(stars[path[0]].x, stars[path[0]].y)
      const whole = Math.floor(p)
      for (let k = 1; k <= whole; k++) ctx.lineTo(stars[path[k]].x, stars[path[k]].y)
      let head = stars[path[whole]]
      if (whole < path.length - 1) {
        const a = stars[path[whole]]
        const b = stars[path[whole + 1]]
        const f = p - whole
        head = { ...a, x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }
        ctx.lineTo(head.x, head.y)
      }
      ctx.stroke()

      ctx.shadowColor = 'white'
      ctx.shadowBlur = 8
      ctx.fillStyle = 'white'
      for (let k = 0; k <= whole; k++) {
        const s = stars[path[k]]
        ctx.beginPath()
        ctx.arc(s.x, s.y, s.r + 0.7, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.beginPath()
      ctx.arc(head.x, head.y, 1.6, 0, Math.PI * 2) // the travelling point of light
      ctx.fill()
      ctx.shadowBlur = 0
    }

    const loop = (now: number) => {
      draw(now)
      raf = requestAnimationFrame(loop)
    }

    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    canvas.addEventListener('pointermove', onMove)
    raf = requestAnimationFrame(loop)
    return () => {
      ro.disconnect()
      canvas.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(raf)
    }
  }, [])

  return <canvas ref={ref} aria-hidden="true" className="h-48 w-full sm:h-56" />
}

export const Footer = () => {
  const year = new Date().getFullYear()

  return (
    <footer className="border-t border-neutral-800 bg-black text-neutral-400">
      <div className="mx-auto flex w-11/12 flex-col gap-4 pt-6 pb-6 md:w-10/12">
        <SkyPath />
        <div className="flex items-center justify-between text-xs text-neutral-500">
          <p>&copy; {year} Toko</p>
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault()
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
            className="transition-colors hover:text-white"
          >
            Back to top
          </a>
        </div>
      </div>
    </footer>
  )
}

export default Footer
