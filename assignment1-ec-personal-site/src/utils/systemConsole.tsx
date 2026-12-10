// SystemConsole simulation: state, per-frame step, and event helpers
import {
  type Pt,
  type Job,
  type Packet,
  type Worker,
  type Log,
  CLIENT,
  API,
  REDIS,
  QUEUE,
  WORKERS,
  DB,
  COLOR,
  SPEED,
  BUCKET,
  REFILL,
  BASE_RPS,
  SPIKE_RPS,
  MAX_TRIES,
  SLOWMO,
} from '../constants/systemConsole'

export const makeSim = () => ({
  now: 0,
  nextId: 1,
  packets: [] as Packet[],
  queue: [] as Job[],
  delayed: [] as { at: number; job: Job }[],
  workers: WORKERS.map((): Worker => ({ job: null, busyUntil: 0, downUntil: 0, down: false })),
  tokens: BUCKET,
  nextArrival: 0.3,
  spikeUntil: 0,
  latencies: [] as number[],
  completed: [] as number[],
  rejected: 0,
  series: [] as number[],
  nextSample: 0,
  logs: [] as Log[],
})
export type Sim = ReturnType<typeof makeSim>

export const send = (s: Sim, from: Pt, to: Pt, color: string, done: () => void = () => {}) =>
  s.packets.push({ from, to, t: 0, len: Math.hypot(to[0] - from[0], to[1] - from[1]), color, done })

export const log = (s: Sim, text: string, color = '#a3a3a3') => {
  s.logs.unshift({ id: s.nextId++, time: new Date().toLocaleTimeString('en-GB'), text, color })
  s.logs.length = Math.min(s.logs.length, 6)
}

export const step = (s: Sim, dt: number) => {
  s.now += dt
  const now = s.now
  s.tokens = Math.min(BUCKET, s.tokens + REFILL * dt)

  // arrivals (Poisson)
  if (now >= s.nextArrival) {
    const rps = now < s.spikeUntil ? SPIKE_RPS : BASE_RPS
    s.nextArrival = now - Math.log(1 - Math.random()) / rps
    const job: Job = { id: s.nextId++, start: now, tries: 0 }
    send(s, CLIENT, API, COLOR.req, () =>
      send(s, API, REDIS, COLOR.cache, () =>
        send(s, REDIS, API, COLOR.cache, () => {
          if (s.tokens >= 1) {
            s.tokens--
            send(s, API, QUEUE, COLOR.req, () => s.queue.push(job))
          } else {
            s.rejected++
            log(s, `429 Too Many Requests · job #${job.id} throttled`, COLOR.fail)
            send(s, API, CLIENT, COLOR.fail)
          }
        }),
      ),
    )
  }

  // backoff timers
  s.delayed = s.delayed.filter((d) => (d.at <= now ? (s.queue.push(d.job), false) : true))

  s.workers.forEach((w, i) => {
    if (w.down) {
      if (now < w.downUntil) return
      w.down = false
      log(s, `worker-${i + 1} restarted · health check passed`, COLOR.ok)
    }
    if (!w.job && s.queue.length) {
      const job = s.queue.shift()!
      w.job = job
      w.busyUntil = Infinity
      send(s, QUEUE, WORKERS[i], COLOR.req, () => {
        if (w.job === job) w.busyUntil = s.now + 0.15 + Math.random() * 0.3
      })
    }
    if (w.job && now >= w.busyUntil) {
      const job = w.job
      w.job = null
      if (Math.random() < 0.06) fail(s, i, job, 'timed out')
      else
        send(s, WORKERS[i], DB, COLOR.ok, () => {
          const ms = ((s.now - job.start) * 1000) / SLOWMO
          s.latencies.push(ms)
          if (s.latencies.length > 100) s.latencies.shift()
          s.completed.push(s.now)
          log(s, `200 job #${job.id} committed · ${Math.round(ms)}ms`)
        })
    }
  })

  // move packets; collect arrivals first so callbacks can safely push new packets
  const arrived: Packet[] = []
  s.packets = s.packets.filter((p) => {
    p.t += SPEED * dt
    return p.t < p.len || (arrived.push(p), false)
  })
  arrived.forEach((p) => p.done())

  if (now >= s.nextSample) {
    s.nextSample = now + 0.5
    s.completed = s.completed.filter((t) => t > now - 1)
    s.series.push(s.completed.length)
    if (s.series.length > 48) s.series.shift()
  }
}

export const fail = (s: Sim, i: number, job: Job, why: string) => {
  job.tries++
  if (job.tries >= MAX_TRIES) {
    log(s, `job #${job.id} ${why} ${MAX_TRIES}x → dead-letter queue`, COLOR.fail)
    return
  }
  const backoff = 200 * 2 ** (job.tries - 1)
  log(s, `worker-${i + 1}: job #${job.id} ${why} · retry ${job.tries} in ${backoff}ms`, COLOR.retry)
  send(s, WORKERS[i], QUEUE, COLOR.retry, () => s.delayed.push({ at: s.now + backoff / 1000, job }))
}

export const startLoadTest = (s: Sim) => {
  if (s.now < s.spikeUntil) return
  s.spikeUntil = s.now + 5
  log(s, `load test started · ${SPIKE_RPS} req/s for 5s`, COLOR.cache)
}

export const p99 = (xs: number[]) => {
  if (!xs.length) return 0
  const sorted = [...xs].sort((a, b) => a - b)
  return Math.round(sorted[Math.floor(sorted.length * 0.99)] ?? sorted[sorted.length - 1])
}
