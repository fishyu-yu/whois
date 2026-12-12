import { useId } from 'react'

/** 装饰图不代表实际网络位置、路由或报价序列。 */
export function DomainGlobe() {
  const id = useId()
  return <svg viewBox="0 0 256 240" fill="none" aria-hidden="true" className="domain-globe">
    <defs>
      <radialGradient id={`${id}-sphere`} cx="35%" cy="18%" r="75%">
        <stop stopColor="currentColor" stopOpacity=".13" />
        <stop offset="1" stopColor="currentColor" stopOpacity="0" />
      </radialGradient>
      <pattern id={`${id}-dots`} width="4" height="4" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r="1.25" fill="currentColor" />
      </pattern>
      <clipPath id={`${id}-clip`}><circle cx="132" cy="126" r="108" /></clipPath>
    </defs>
    <circle cx="132" cy="126" r="108" fill={`url(#${id}-sphere)`} stroke="currentColor" strokeOpacity=".38" />
    <g clipPath={`url(#${id}-clip)`} transform="rotate(-18 132 126)">
      <g stroke="currentColor" strokeOpacity=".14" strokeWidth=".8">
        <ellipse cx="132" cy="126" rx="48" ry="108" />
        <ellipse cx="132" cy="126" rx="87" ry="108" />
        <path d="M132 18V234M24 126Q132 180 240 126M24 82Q132 140 240 82M24 44Q132 94 240 44M24 163Q132 218 240 163" />
      </g>
      <g fill={`url(#${id}-dots)`} opacity=".74">
        <path d="M52 70 64 55 80 50 86 40 109 41 98 56 83 56 79 64 96 72 111 61 111 49 138 36 188 34 216 62 225 81 207 78 209 94 190 111 196 131 182 135 171 117 161 119 146 142 138 115 124 109 117 120 98 97 89 98 87 86 81 94 72 87 51 90 60 79Z" />
        <path d="M50 94 77 96 84 103 99 104 105 122 119 132 106 141 99 159 92 163 90 179 80 191 70 176 63 145 44 142 35 125ZM109 169 115 154 117 168 111 177ZM156 148 188 156 201 155 193 163 162 155ZM174 179 199 165 218 192 201 207 188 194 173 198Z" />
      </g>
    </g>
    <g className="globe-routes" stroke="currentColor" strokeWidth="1.1">
      <path d="M58 109Q66 23 169 76Q204 93 213 137" pathLength="1" />
      <path d="M58 109Q129 138 169 76" pathLength="1" strokeOpacity=".55" />
    </g>
    {[[58, 109], [169, 76], [213, 137]].map(([cx, cy]) => <g key={cx} fill="var(--focus)">
      <circle cx={cx} cy={cy} r="9" opacity=".16" />
      <circle cx={cx} cy={cy} r="4" stroke="var(--card)" strokeWidth="1.5" />
    </g>)}
  </svg>
}

export function PriceLine() {
  const id = useId()
  const line = 'M-1 74 16 64 29 68 49 49 65 55 76 44 87 49 105 32 123 43 137 40 147 45 164 26 177 30 194 14'
  return <svg viewBox="0 0 216 96" className="price-line" fill="none" aria-hidden="true" preserveAspectRatio="none">
    <defs>
      <linearGradient id={id} x2="0" y2="1">
        <stop stopColor="currentColor" stopOpacity=".18" />
        <stop offset="1" stopColor="currentColor" stopOpacity="0" />
      </linearGradient>
    </defs>
    <path d="M0 14H216M0 42H216M0 70H216M29 0V96M84 0V96M139 0V96M194 0V96" stroke="var(--hairline)" strokeDasharray="3 4" />
    <g className="line-detail">
      <path d={`${line}V96H-1Z`} fill={`url(#${id})`} />
      <circle cx="194" cy="14" r="9" fill="currentColor" opacity=".16" />
      <circle cx="194" cy="14" r="4" fill="currentColor" stroke="var(--card)" strokeWidth="1.5" />
    </g>
    <path className="price-stroke" d={line} pathLength="1" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
  </svg>
}

export function ServerStack() {
  const id = useId()
  return <svg viewBox="0 0 180 160" fill="none" className="server-stack" aria-hidden="true">
    <defs>
      <linearGradient id={id} x2="1" y2=".7">
        <stop stopColor="var(--muted-foreground)" stopOpacity=".45" />
        <stop offset="1" stopColor="var(--muted-foreground)" stopOpacity=".06" />
      </linearGradient>
    </defs>
    <g stroke="currentColor" strokeDasharray="3 4" opacity=".7">
      <path d="M90 0V160M0 40 180 120M0 120 180 40" />
      <path d="M0 80 90 38 180 80 90 122Z" />
    </g>
    <path d="M90 0V160" stroke="var(--focus)" strokeDasharray="4 4" />
    {[52, 26, 0].map(offset => <g key={offset} transform={`translate(0 ${offset})`}>
      <path d="M38 46v14q0 4 6 7l39 19q7 3 14 0l39-19q6-3 6-7V46" fill="var(--card)" stroke="currentColor" />
      <path d="M44 41 83 22Q90 19 97 22L136 41Q148 47 136 53L97 72Q90 75 83 72L44 53Q32 47 44 41Z" fill="var(--card)" />
      <path d="M44 41 83 22Q90 19 97 22L136 41Q148 47 136 53L97 72Q90 75 83 72L44 53Q32 47 44 41Z" fill={`url(#${id})`} stroke="currentColor" />
      <path d="m48 61 12 6" stroke="var(--focus)" strokeLinecap="round" strokeWidth="2.5" />
      <path d="m114 71 20-10" stroke="currentColor" strokeDasharray="1 3" strokeWidth="4" />
    </g>)}
    <path d="m78 47 12-6 12 6-12 6Z" fill="var(--foreground)" opacity=".8" />
  </svg>
}
