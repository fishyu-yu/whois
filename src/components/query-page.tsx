/**
 * 首页和分享链接共用的查询页面。保留 URL、查询规范化与本地历史的数据流。
 */
"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { usePathname } from "next/navigation"
import dynamic from "next/dynamic"
import { WhoisForm } from "@/components/whois-form"
import { LayoutWrapper } from "@/components/layout-wrapper"
import { Header } from "@/components/header"
import { HistoryPanel, type HistoryItem } from "@/components/history-panel"
import { ChevronRight, Loader2 } from "lucide-react"
import { detectQueryType } from "@/lib/query-utils"
import { normalizeQueryInput, queryFromPath, queryPath } from "@/lib/query-path"

interface WhoisData {
  query: string
  type: string
  result: any
  timestamp: string
}

const HISTORY_STORAGE_KEY = "whois_history"
const WhoisResult = dynamic(() => import("@/components/whois-result").then(module => module.WhoisResult), {
  loading: () => <p role="status" className="mx-auto max-w-xl text-sm text-muted-foreground">正在准备查询结果…</p>,
})

const examples = [
  { value: 'baidu.com', type: 'domain' },
  { value: '8.8.8.8', type: 'ip' },
  { value: 'AS15169', type: 'asn' },
]

export function QueryPage() {
  const pathname = usePathname()
  const [currentResult, setCurrentResult] = useState<WhoisData | null>(null)
  const [loading, setLoading] = useState(false)
  const [activeQuery, setActiveQuery] = useState("")
  const [history, setHistory] = useState<HistoryItem[]>([])
  const [showHistory, setShowHistory] = useState(false)
  const handledQuery = useRef("")
  const requestId = useRef(0)
  const activeRequest = useRef<AbortController | null>(null)
  const isCompact = loading || Boolean(currentResult)

  // 更新地址栏而不触发路由重载，前进/后退仍由 usePathname 同步。
  const updateURLPath = (query: string, mode: "push" | "replace") => {
    const path = queryPath(query)
    if (window.location.pathname !== path) {
      window.history[mode === "push" ? "pushState" : "replaceState"](null, "", path)
    }
  }

  useEffect(() => {
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(HISTORY_STORAGE_KEY) || "[]")
      if (Array.isArray(parsed)) {
        setHistory(parsed.filter((item): item is HistoryItem =>
          Boolean(item && typeof item.query === "string" && typeof item.type === "string" && typeof item.timestamp === "string")
        ).slice(0, 20))
      }
    } catch { /* 历史记录不可用时仍可正常查询。 */ }
    return () => {
      // Invalidate the latest numeric request sequence, rather than a DOM ref.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      requestId.current++
      handledQuery.current = ""
      activeRequest.current?.abort()
    }
  }, [])

  const handleQuery = useCallback(async (input: string, type: string, dataSource = "auto", mode: "push" | "replace" = "push") => {
    const query = normalizeQueryInput(input)
    const id = ++requestId.current
    activeRequest.current?.abort()
    const controller = new AbortController()
    activeRequest.current = controller
    handledQuery.current = query
    const addHistory = (item: HistoryItem) => setHistory(previous => {
      const list = [item, ...previous.filter(h => !(h.query === item.query && h.type === item.type))].slice(0, 20)
      try { localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(list)) } catch {}
      return list
    })
    updateURLPath(query, mode)
    setActiveQuery(query)
    setLoading(true)
    // Load result presentation alongside the actual request, keeping it off the
    // home page's critical path without delaying a fast API response.
    void import("@/components/whois-result").catch(() => {})

    try {
      const response = await fetch("/api/whois", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, type, dataSource }),
        signal: controller.signal,
      })
      if (id !== requestId.current) return

      if (!response.ok) {
        let message = "查询失败"
        try {
          const error = await response.json()
          message = error?.error || error?.details || message
        } catch {}
        if (id !== requestId.current) return
        const errorData: WhoisData = { query, type, result: { error: message }, timestamp: new Date().toISOString() }
        setCurrentResult(errorData)
        addHistory({ query, type, timestamp: errorData.timestamp })
        return
      }

      const result = await response.json()
      if (id !== requestId.current) return
      const canonicalQuery = result.query || query
      handledQuery.current = canonicalQuery
      setActiveQuery(canonicalQuery)
      updateURLPath(canonicalQuery, "replace")
      const newData: WhoisData = {
        query: canonicalQuery,
        type: result.type || type,
        result: result.data || result,
        timestamp: new Date().toISOString(),
      }
      setCurrentResult(newData)
      addHistory({ query: canonicalQuery, type: newData.type, timestamp: newData.timestamp })
    } catch (error) {
      if (id !== requestId.current || controller.signal.aborted) return
      console.error(error)
      setCurrentResult({ query, type, result: { error: "网络请求失败" }, timestamp: new Date().toISOString() })
    } finally {
      if (id === requestId.current) {
        setLoading(false)
        activeRequest.current = null
      }
    }
  }, [])

  useEffect(() => {
    const query = normalizeQueryInput(queryFromPath(pathname))
    if (query) {
      if (query !== handledQuery.current) void handleQuery(query, detectQueryType(query), "auto", "replace")
    } else {
      requestId.current++
      activeRequest.current?.abort()
      activeRequest.current = null
      handledQuery.current = ""
      setActiveQuery("")
      setCurrentResult(null)
      setLoading(false)
    }
  }, [pathname, handleQuery])

  const openHistory = () => setShowHistory(true)
  const reopen = (item: HistoryItem) => { setShowHistory(false); void handleQuery(item.query, item.type) }

  return <LayoutWrapper>
    <Header onHistoryClick={openHistory} />
    <main id="main-content" className={isCompact ? 'page-width flex-1 scroll-mt-13 py-6 sm:py-8' : 'mx-auto w-full max-w-2xl flex-1 scroll-mt-13 px-4 pb-16 pt-20 sm:px-6 sm:pt-28'}>
      <section aria-label="注册信息查询" className="mx-auto w-full max-w-xl">
        {!isCompact && <div className="mb-8 text-center">
          <h1 className="font-display text-[40px] leading-[1.1] font-semibold tracking-[-0.03em] sm:text-5xl">Whois 查询</h1>
          <p className="mx-auto mt-4 max-w-sm text-[17px] leading-relaxed text-balance text-quiet sm:max-w-none">查询域名、IP 与自治系统信息，实时获取参考报价。</p>
        </div>}
        <WhoisForm onSubmit={handleQuery} loading={loading} defaultValue={activeQuery} />
        {!isCompact && <div role="group" aria-label="查询示例" className="mt-2 flex flex-wrap items-center justify-center gap-x-1.5 font-mono text-[13px] text-quiet">
          <span>示例：</span>
          {examples.map(({ value, type }, index) => (
            <span key={value} className="inline-flex items-center gap-1.5">
              {index > 0 && <span aria-hidden="true">·</span>}
              <button type="button" className="min-h-8 rounded-sm px-0.5 hover:text-foreground focus-visible:text-foreground" onClick={() => void handleQuery(value, type)}>{value}</button>
            </span>
          ))}
        </div>}
      </section>
      {!isCompact && <section aria-labelledby="recent-title" className="mx-auto mt-16 w-full max-w-xl">
        <h2 id="recent-title" className="text-center text-sm font-medium">最近查询</h2>
        {history.length ? <ul className="mt-3">
          {history.slice(0, 3).map(item => {
            const date = new Date(item.timestamp)
            return <li key={`${item.type}-${item.query}`} className="border-b border-hairline">
              <button type="button" onClick={() => reopen(item)} className="group flex min-h-12 w-full items-center gap-2 px-1 py-2 text-left focus-visible:outline-offset-[-2px] sm:gap-3">
                <span className="min-w-0 flex-1 font-mono text-sm wrap-anywhere">{item.query}</span>
                {!Number.isNaN(date.valueOf()) && <time dateTime={item.timestamp} className="shrink-0 text-xs text-quiet tabular-nums">{date.toLocaleDateString('zh-CN')}</time>}
                <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-quiet opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 motion-safe:transition-opacity" />
              </button>
            </li>
          })}
        </ul> : <p className="mt-4 text-center text-[13px] text-quiet">暂无查询记录</p>}
      </section>}
      {loading && <p role="status" className="mx-auto mt-5 flex max-w-xl items-center gap-2 text-sm text-muted-foreground wrap-anywhere"><Loader2 aria-hidden="true" className="size-4 shrink-0 animate-spin" /><span>正在查询 {activeQuery}</span></p>}
      {!loading && currentResult && <div className="mt-6"><WhoisResult key={`${currentResult.query}-${currentResult.timestamp}`} data={currentResult} /></div>}
    </main>
    <HistoryPanel open={showHistory} onClose={() => setShowHistory(false)} history={history} activeQuery={activeQuery} onSelect={reopen} />
  </LayoutWrapper>
}
