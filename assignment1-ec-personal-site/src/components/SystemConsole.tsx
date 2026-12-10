import { useEffect, useReducer, useState } from 'react'
import { pulse } from '../constants/stars'
import {
  type Pt,
  CLIENT,
  API,
  REDIS,
  QUEUE,
  WORKERS,
  DB,
  BOX_W,
  BOX_H,
  COLOR,
  BUCKET,
  SLOWMO,
} from '../constants/systemConsole'
import { makeSim, step, log, fail, startLoadTest, p99 } from '../utils/systemConsole'

const Box = ({ at, label, sub, stroke = '#404040', onClick }: {
  at: Pt; label: string; sub?: string; stroke?: string; onClick?: () => void
}) => (
  <g
    transform={`translate(${at[0] - BOX_W / 2} ${at[1] - BOX_H / 2})`}
    onClick={onClick}
    className={onClick ? 'cursor-pointer' : undefined}
  >
    <rect width={BOX_W} height={BOX_H} rx={8} fill="#0a0a0a" stroke={stroke} strokeWidth={1.25} style={{ transition: 'stroke 200ms' }} />
    <text x={BOX_W / 2} y={sub ? 17 : 24} textAnchor="middle" fill="#f5f5f5" fontSize={11} fontWeight={500}>
      {label}
    </text>
    {sub && (
      <text x={BOX_W / 2} y={30} textAnchor="middle" fill="#737373" fontSize={8.5}>
        {sub}
      </text>
    )}
  </g>
)

export const SystemConsole = () => {
  // mutable sim object, mutated in place each frame; pre-run 6s so the panel is already busy on first paint
  const [s] = useState(() => {
    const sim = makeSim()
    for (let i = 0; i < 360; i++) step(sim, 1 / 60)
    return sim
  })
  const [, render] = useReducer((x: number) => x + 1, 0)

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const loop = (t: number) => {
      step(s, Math.min((t - last) / 1000, 0.05)) // clamp so a background tab doesn't teleport packets
      pulse.load = s.now < s.spikeUntil ? 1 : 0
      last = t
      render()
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    // other parts of the page (project card) can start the demo with window.dispatchEvent(new Event('run-load-test'))
    const onDemo = () => startLoadTest(s)
    window.addEventListener('run-load-test', onDemo)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('run-load-test', onDemo)
    }
  }, [s])

  const spiking = s.now < s.spikeUntil
  const rps = s.series[s.series.length - 1] ?? 0
  const maxSeries = Math.max(8, ...s.series)
  const spark = s.series.map((v, i) => `${(i / 47) * 100},${28 - (v / maxSeries) * 26}`).join(' ')

  const crash = (i: number) => {
    const w = s.workers[i]
    if (w.down) return
    w.down = true
    w.downUntil = s.now + 4
    log(s, `worker-${i + 1} crashed (SIGKILL)`, COLOR.fail)
    if (w.job) fail(s, i, w.job, 'lost in crash')
    w.job = null
  }

  const links: [Pt, Pt][] = [
    [CLIENT, API], [API, REDIS], [API, QUEUE],
    ...WORKERS.flatMap((w): [Pt, Pt][] => [[QUEUE, w], [w, DB]]),
  ]

  return (
    <div className="relative w-full font-mono">
      <div className="relative">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2 text-[11px] text-neutral-400">
            <span className="truncate"> job-cluster · live sim · {SLOWMO}× slow-mo</span>
          </div>
          <button
            type="button"
            onClick={() => startLoadTest(s)}
            disabled={spiking}
            className="shrink-0 rounded-md border border-white/10 px-2.5 py-1 text-[11px] text-neutral-300 transition-colors hover:border-sky-400/60 hover:text-sky-300 disabled:border-sky-400/40 disabled:text-sky-300"
          >
            {spiking ? 'load test running…' : '▶ run load test'}
          </button>
        </div>

        <svg viewBox="0 20 566 256" className="block w-full" role="img" aria-label="Animated diagram of requests flowing through an API, Redis rate limiter, job queue, three workers and PostgreSQL">
          <defs>
            <filter id="glow" x="-200%" y="-200%" width="500%" height="500%">
              <feGaussianBlur stdDeviation="2.5" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {links.map(([a, b], i) => (
            <g key={i}>
              <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#262626" strokeWidth={1} />
              <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#3f3f46" strokeWidth={1} className="flow-dash" />
            </g>
          ))}

          {s.packets.map((p, i) => {
            const f = p.t / p.len
            return (
              <circle
                key={i}
                cx={p.from[0] + (p.to[0] - p.from[0]) * f}
                cy={p.from[1] + (p.to[1] - p.from[1]) * f}
                r={2.6}
                fill={p.color}
                filter="url(#glow)"
              />
            )
          })}

          <Box at={CLIENT} label="Clients" sub="HTTP" />
          <Box at={API} label="API" sub="Spring Boot" stroke={spiking ? '#38bdf8' : undefined} />
          <Box at={REDIS} label="Redis" sub={`bucket ${Math.floor(s.tokens)}/${BUCKET}`} stroke={s.tokens < 1 ? COLOR.fail : undefined} />
          <Box at={QUEUE} label="Queue" sub={`depth ${s.queue.length}`} stroke={s.queue.length > 4 ? COLOR.retry : undefined} />
          {s.queue.slice(0, 10).map((_, i) => (
            <rect key={i} x={QUEUE[0] - 30 + i * 6.2} y={QUEUE[1] + BOX_H / 2 + 5} width={4.5} height={6} rx={1} fill={COLOR.retry} opacity={0.8} />
          ))}
          {s.workers.map((w, i) => (
            <Box
              key={i}
              at={WORKERS[i]}
              label={`worker-${i + 1}`}
              sub={w.down ? 'down' : w.job ? 'processing' : 'idle'}
              stroke={w.down ? COLOR.fail : w.job ? COLOR.ok : undefined}
              onClick={() => crash(i)}
            />
          ))}
          <Box at={DB} label="Postgres" sub="primary" />
        </svg>

        <div className="grid grid-cols-4 text-center">
          {[
            ['throughput', `${rps}/s`],
            ['p99', `${p99(s.latencies)}ms`],
            ['queued', s.queue.length + s.delayed.length],
            ['429s', s.rejected],
          ].map(([k, v]) => (
            <div key={k} className="px-2 py-2.5">
              <p className="text-[10px] tracking-wider text-neutral-500 uppercase">{k}</p>
              <p className="mt-0.5 text-sm text-neutral-100 tabular-nums">{v}</p>
            </div>
          ))}
        </div>

        <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="block h-8 w-full" aria-hidden="true">
          <polyline points={spark} fill="none" stroke={COLOR.ok} strokeWidth={1} vectorEffect="non-scaling-stroke" />
        </svg>

        <ul className="h-[126px] space-y-1 overflow-hidden px-4 py-3 text-[11px] leading-4" aria-live="off">
          {s.logs.map((l, i) => (
            <li key={l.id} className="truncate" style={{ opacity: 1 - i * 0.14 }}>
              <span className="text-neutral-600">{l.time}</span>{' '}
              <span style={{ color: l.color }}>{l.text}</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-3 text-center font-sans text-xs text-neutral-500">
        Click a worker to crash it. Watch the system recover on its own.
      </p>
    </div>
  )
}
