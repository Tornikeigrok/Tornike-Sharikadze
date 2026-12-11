import { useEffect, useRef, useState } from 'react'
import { NAV_LINKS } from '../constants/navigation'

const last = NAV_LINKS.length - 1

// 0..1 along the track. Light sits exactly on station i when section i reaches ~40% down the viewport,
// and glides linearly between stations as you scroll between sections.
const progress = () => {
  const max = document.documentElement.scrollHeight - innerHeight
  let prev = 0
  const tops = NAV_LINKS.map(({ id }) => {
    const el = document.getElementById(id)
    const t = el ? el.getBoundingClientRect().top + scrollY - innerHeight * 0.4 : 0
    return (prev = Math.min(Math.max(t, prev), max)) // clamp + keep increasing
  })
  const y = scrollY
  if (y <= tops[0]) return 0
  for (let i = 0; i < last; i++) {
    if (y < tops[i + 1]) return (i + (y - tops[i]) / (tops[i + 1] - tops[i])) / last
  }
  return 1
}

// mouth curve per section: easy smile on About, focused flat line while reading Background, big grin on Contact
const MOUTH = [16.2, 15.2, 18]

// home button with a face that watches the visitor's cursor and changes expression with the section
const Face = ({ mood }: { mood: number }) => {
  const ref = useRef<HTMLAnchorElement>(null)
  const [look, setLook] = useState({ x: 0, y: 0 })
  const [hover, setHover] = useState(false)

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const r = ref.current?.getBoundingClientRect()
      if (!r) return
      const dx = e.clientX - (r.left + r.width / 2)
      const dy = e.clientY - (r.top + r.height / 2)
      const d = Math.hypot(dx, dy) || 1
      const k = Math.min(1.4, d / 60) / d // pupils max 1.4 units off-centre
      setLook({ x: dx * k, y: dy * k })
    }
    addEventListener('pointermove', onMove, { passive: true })
    return () => removeEventListener('pointermove', onMove)
  }, [])

  const c = hover ? 18.5 : MOUTH[mood]

  return (
    <a
      ref={ref}
      href="#top"
      aria-label="Back to top"
      onClick={(e) => {
        e.preventDefault()
        scrollTo({ top: 0, behavior: 'smooth' })
      }}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-neutral-700 text-neutral-300 transition-colors hover:border-neutral-500 hover:text-white sm:h-9 sm:w-9"
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true">
        <g style={{ transform: `translate(${look.x}px, ${look.y}px)`, transition: 'transform 150ms ease-out' }}>
          {[8, 16].map((cx) => (
            <circle
              key={cx}
              cx={cx}
              cy="10"
              r="1.6"
              fill="currentColor"
              className="origin-center animate-[blink_3.7s_ease-in-out_infinite]"
              style={{ transformBox: 'fill-box' }}
            />
          ))}
        </g>
        {/* same command structure for every mood so browsers that support it animate `d` between them */}
        <path
          d={`M8 15 Q12 ${c} 16 15`}
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          fill="none"
          style={{ transition: 'd 400ms ease' }}
        />
      </svg>
    </a>
  )
}

export const NavigationBar = () => {
  const [x, setX] = useState(0)

  useEffect(() => {
    const update = () => setX(progress())
    update()
    addEventListener('scroll', update, { passive: true })
    addEventListener('resize', update)
    return () => {
      removeEventListener('scroll', update)
      removeEventListener('resize', update)
    }
  }, [])

  const current = Math.round(x * last)

  return (
    <header id="top" className="fixed top-0 z-50 w-full bg-linear-to-b from-black via-black/80 to-transparent p-3 text-white sm:p-4">
      <nav aria-label="Primary" className="mx-auto w-11/12 md:w-10/12">
        <div className="flex items-center justify-between gap-6 sm:gap-12">
          <span className="text-base sm:text-lg md:text-xl">Toko</span>

          {/* a thin orbit line; a point of light travels it with scroll and lights each section's station as it passes */}
          <div className="relative max-w-xl flex-1 pb-5">
            <div className="h-px bg-neutral-800" />
            <div
              className="absolute top-0 left-0 h-px bg-linear-to-r from-transparent to-white/70"
              style={{ width: `${x * 100}%` }}
            />
            <div
              className="absolute -top-[2.5px] h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-white shadow-[0_0_10px_2px_rgba(255,255,255,0.55)]"
              style={{ left: `${x * 100}%` }}
            />

            <ul>
              {NAV_LINKS.map(({ id, label }, i) => {
                const at = (i / last) * 100
                const lit = x * last >= i - 0.02
                return (
                  <li
                    key={id}
                    className="absolute top-0"
                    style={{ left: `${at}%` }}
                  >
                    <span
                      className={`absolute -top-[1.5px] h-[3px] w-[3px] -translate-x-1/2 rounded-full transition-colors duration-500 ${lit ? 'bg-white' : 'bg-neutral-700'}`}
                    />
                    <a
                      href={`#${id}`}
                      aria-current={current === i ? 'location' : undefined}
                      onClick={(e) => {
                        e.preventDefault()
                        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
                      }}
                      className={`absolute top-2 text-[9px] tracking-[0.2em] whitespace-nowrap uppercase transition-colors duration-500 hover:text-white sm:text-[10px] ${
                        i === 0 ? '' : i === last ? '-translate-x-full' : '-translate-x-1/2'
                      } ${current === i ? 'text-white' : lit ? 'text-neutral-400' : 'text-neutral-600'}`}
                    >
                      {label}
                    </a>
                  </li>
                )
              })}
            </ul>
          </div>

          <Face mood={current} />
        </div>
      </nav>
    </header>
  )
}

export default NavigationBar
