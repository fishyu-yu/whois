"use client"

import { useEffect, useState, type CSSProperties } from 'react'
import { ArrowUpRight, Tag } from 'lucide-react'
import type { RegistrarQuote } from '@/lib/nazhumi'

interface Props { domain: string; registrar: unknown; registrarUrl: unknown; registrarIanaId: unknown; style?: CSSProperties }
type State = 'loading' | 'missing' | 'error' | RegistrarQuote

export function RegistrarPricing({ domain, registrar, registrarUrl, registrarIanaId, style }: Props) {
  const [state, setState] = useState<State>('loading')
  const [attempt, setAttempt] = useState(0)
  // A repeated, conflicting WHOIS field is not a single registrar identity.
  const ambiguous = [registrar, registrarUrl, registrarIanaId].some(Array.isArray)
  const name = typeof registrar === 'string' ? registrar.trim() : undefined
  const url = typeof registrarUrl === 'string' ? registrarUrl.trim() : undefined
  const iana = typeof registrarIanaId === 'string' || typeof registrarIanaId === 'number' ? String(registrarIanaId).trim() : undefined
  const identified = !ambiguous && Boolean(name || iana)

  useEffect(() => {
    if (!identified) return
    const controller = new AbortController()
    const lookup = async () => {
      setState('loading')
      try {
        const response = await fetch('/api/pricing', { method: 'POST', signal: controller.signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ domain, registrar: name, registrarUrl: url, registrarIanaId: iana }) })
        if (!response.ok) throw new Error('报价请求失败')
        const { quote } = await response.json()
        if (!controller.signal.aborted) setState(quote ?? 'missing')
      } catch { if (!controller.signal.aborted) setState('error') }
    }
    void lookup()
    return () => controller.abort()
  }, [domain, name, url, iana, identified, attempt])

  const quote = identified && typeof state === 'object' ? state : null
  const money = (value: number | null) => value === null ? '暂无报价' : new Intl.NumberFormat('zh-CN', { style: 'currency', currency: quote!.currency, currencyDisplay: 'code', maximumFractionDigits: 6 }).format(value)
  return <section style={style} className="result-enter quiet-surface quote-section" aria-labelledby="quote-title">
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <h2 id="quote-title" className="flex items-center gap-2.5 text-base font-semibold sm:text-lg"><span className="lookup-glyph"><Tag aria-hidden="true" className="size-4" /></span>注册商参考价</h2>
      <a href={quote?.sourceUrl || 'https://www.nazhumi.com/'} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 rounded-md text-sm font-medium text-signal underline-offset-4 hover:underline">Nazhumi 比价 <ArrowUpRight aria-hidden="true" size={15} /></a>
    </div>
    <div aria-live="polite">
      {quote ? <>
        <p className="mt-2 text-sm text-muted-foreground">{quote.registrarName} 的 <strong className="text-foreground">.{quote.suffix}</strong> 标准报价</p>
        <dl className="quote-values">{([['续费', quote.renew], ['注册', quote.register], ['转入', quote.transfer]] as const).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{money(value)}</dd></div>)}</dl>
        <p className="mt-3 text-xs leading-6 text-muted-foreground">{quote.updatedAt && <>报价更新于 <time dateTime={quote.updatedAt}>{new Date(quote.updatedAt).toLocaleDateString('zh-CN')}</time>。 </>}仅供参考，溢价域名或促销价可能不同，以注册商结算为准。</p>
      </> : <p className="mt-3 text-sm leading-6 text-muted-foreground">{!identified ? '注册记录未能确定唯一注册商，无法匹配报价。' : state === 'loading' ? '正在匹配当前注册商的报价…' : state === 'error' ? <>暂时无法获取报价。 <button type="button" className="min-h-11 rounded-md px-1 font-medium text-signal underline underline-offset-4" onClick={() => setAttempt(n => n + 1)}>重试报价</button></> : '未找到与当前注册商和域名后缀同时匹配的报价。'}</p>}
    </div>
  </section>
}
