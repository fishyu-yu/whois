"use client"

import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUpRight, Tag } from 'lucide-react'
import { EASE_APPLE } from '@/lib/motion'
import type { RegistrarQuote } from '@/lib/nazhumi'

interface Props { domain: string; registrar: unknown; registrarUrl: unknown; registrarIanaId: unknown }
type State = 'loading' | 'missing' | 'error' | RegistrarQuote

export function RegistrarPricing({ domain, registrar, registrarUrl, registrarIanaId }: Props) {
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

  // Without a matched quote the section keeps a single compact line instead of
  // reserving the full quote card height. The retry action stays outside the
  // truncating text so it can never be clipped.
  const compactSection = <section aria-labelledby="quote-title" aria-busy={(identified && state === 'loading') || undefined}
    className="quiet-surface flex min-h-12 min-w-0 items-center justify-between gap-3 rounded-xl px-4 py-2.5 sm:px-5">
    <div className="flex min-w-0 items-center gap-2.5">
      <Tag aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      <h2 id="quote-title" className="sr-only">注册商参考价</h2>
      <p className="min-w-0 truncate text-xs leading-5 text-muted-foreground sm:text-[13px]">
        {!identified ? '注册记录未能确定唯一注册商，无法匹配报价。'
          : state === 'loading' ? '正在匹配当前注册商的报价…'
          : state === 'error' ? '暂时无法获取报价。'
          : '未找到与当前注册商和域名后缀同时匹配的报价。'}
      </p>
      {state === 'error' && identified && (
        <button type="button" onClick={() => setAttempt(n => n + 1)}
          className="shrink-0 rounded-sm text-xs font-medium text-primary underline underline-offset-2 transition-transform duration-150 active:scale-[0.97] hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:active:scale-100">
          重试报价
        </button>
      )}
    </div>
    <a href="https://www.nazhumi.com/" target="_blank" rel="noreferrer"
      className="inline-flex shrink-0 items-center gap-1 rounded-sm text-xs font-medium text-primary hover:underline">
      Nazhumi 比价 <ArrowUpRight aria-hidden="true" size={14} />
    </a>
  </section>

  const quoteSection = quote && <section className="quote-section" aria-labelledby="quote-title">
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <h2 id="quote-title" className="flex items-center gap-2 text-lg font-semibold"><Tag aria-hidden="true" className="size-5 text-primary" />注册商参考价</h2>
      <a href={quote.sourceUrl || 'https://www.nazhumi.com/'} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">Nazhumi 比价 <ArrowUpRight aria-hidden="true" size={15} /></a>
    </div>
    <div aria-live="polite">
      <p className="mt-2 text-sm text-muted-foreground">{quote.registrarName} 的 <strong className="text-foreground">.{quote.suffix}</strong> 标准报价</p>
      <dl className="quote-values">{([['续费', quote.renew], ['注册', quote.register], ['转入', quote.transfer]] as const).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{money(value)}</dd></div>)}</dl>
      <p className="mt-3 text-xs leading-6 text-muted-foreground">{quote.updatedAt && <>报价更新于 <time dateTime={quote.updatedAt}>{new Date(quote.updatedAt).toLocaleDateString('zh-CN')}</time>。 </>}仅供参考，溢价域名或促销价可能不同，以注册商结算为准。</p>
    </div>
  </section>

  // 报价异步到达时从紧凑提示条柔和上浮为完整报价卡；失败回退不重复入场。
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={quote ? 'quote' : 'pending'}
        initial={quote ? { opacity: 0, y: 8 } : false}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, transition: { duration: 0.12, ease: EASE_APPLE } }}
        transition={{ duration: 0.32, ease: EASE_APPLE }}
      >
        {quoteSection || compactSection}
      </motion.div>
    </AnimatePresence>
  )
}
