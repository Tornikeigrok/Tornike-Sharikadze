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

// written by SystemConsole, read by Stars: load = 1 while a load test runs
export const pulse = { load: 0 }
