// diagram layout (svg units) and simulation tuning for SystemConsole
export type Pt = [number, number]
export const CLIENT: Pt = [52, 150]
export const API: Pt = [170, 150]
export const REDIS: Pt = [170, 50]
export const QUEUE: Pt = [295, 150]
export const WORKERS: Pt[] = [[412, 58], [412, 150], [412, 242]]
export const DB: Pt = [514, 150]
export const BOX_W = 84
export const BOX_H = 40

export const COLOR = { req: '#e5e7eb', ok: '#34d399', retry: '#fbbf24', fail: '#f87171', cache: '#60a5fa' }
export const SPEED = 260 // px per second
export const BUCKET = 10 // token bucket capacity
export const REFILL = 6 // tokens per second
export const BASE_RPS = 2.2
export const SPIKE_RPS = 24
export const MAX_TRIES = 4
export const SLOWMO = 20 // animation runs 20x slower than the latencies it reports

export type Job = { id: number; start: number; tries: number }
export type Packet = { from: Pt; to: Pt; t: number; len: number; color: string; done: () => void }
export type Worker = { job: Job | null; busyUntil: number; downUntil: number; down: boolean }
export type Log = { id: number; time: string; text: string; color: string }
