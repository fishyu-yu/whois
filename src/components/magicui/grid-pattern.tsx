// Adapted from Magic UI Grid Pattern (MIT). See THIRD_PARTY_NOTICES.md.
import { useId } from 'react'

interface GridPatternProps {
  className?: string
  cell?: number
  squares?: ReadonlyArray<readonly [x: number, y: number]>
}

export function GridPattern({ className, cell = 40, squares }: GridPatternProps) {
  const id = useId()
  return (
    <svg aria-hidden="true" className={className} focusable="false">
      <defs>
        <pattern id={id} width={cell} height={cell} patternUnits="userSpaceOnUse" x={-1} y={-1}>
          <path d={`M.5 ${cell}V.5H${cell}`} fill="none" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" stroke="none" fill={`url(#${id})`} />
      {squares?.map(([x, y]) => (
        <rect key={`${x}-${y}`} width={cell - 1} height={cell - 1} x={x * cell} y={y * cell} stroke="none" />
      ))}
    </svg>
  )
}
