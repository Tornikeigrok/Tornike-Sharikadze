import { useRef } from 'react'
import { motion, useInView } from 'framer-motion'
import { SKILLS } from '../constants/resume'
import { W, H, SHAPES } from '../constants/skillConstellations'

const Constellation = ({ category, items }: { category: string; items: string[] }) => {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, amount: 0.6 })
  const { stars, edges } = SHAPES[category]

  return (
    <div ref={ref}>
      <div className="relative aspect-[4/3]">
        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
          {edges.map(([a, b], i) => (
            <motion.line
              key={i}
              x1={stars[a][0]}
              y1={stars[a][1]}
              x2={stars[b][0]}
              y2={stars[b][1]}
              stroke="#525252"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={inView ? { pathLength: 1, opacity: 1 } : undefined}
              transition={{ duration: 0.6, delay: 0.4 + i * 0.15, ease: 'easeInOut' }}
            />
          ))}
          {stars.map(([x, y], i) => (
            <motion.g
              key={i}
              initial={{ opacity: 0, scale: 0 }}
              animate={inView ? { opacity: 1, scale: 1 } : undefined}
              transition={{ duration: 0.4, delay: i * 0.1 }}
            >
              <circle cx={x} cy={y} r={6} fill="white" className="twinkle" style={{ animationDelay: `${(i * 0.7) % 3}s` }} />
              <circle cx={x} cy={y} r={2} fill="white" />
            </motion.g>
          ))}
        </svg>

        {stars.map(([x, y, side], i) => (
          <motion.span
            key={items[i]}
            className={`absolute bg-black px-1 text-sm whitespace-nowrap text-neutral-300 ${
              side === 'r' ? 'translate-x-2' : '-translate-x-[calc(100%+0.5rem)]'
            } -translate-y-1/2`}
            style={{ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` }}
            initial={{ opacity: 0 }}
            animate={inView ? { opacity: 1 } : undefined}
            transition={{ duration: 0.5, delay: 0.2 + i * 0.1 }}
          >
            {items[i]}
          </motion.span>
        ))}
      </div>
      <p className="mt-4 text-xs tracking-widest text-neutral-500 uppercase">{category}</p>
    </div>
  )
}

export const SkillConstellations = () => (
  <div className="mt-8 grid grid-cols-1 gap-x-12 gap-y-14 sm:grid-cols-2 xl:grid-cols-4">
    {SKILLS.map(({ category, items }) => (
      <Constellation key={category} category={category} items={items} />
    ))}
  </div>
)
