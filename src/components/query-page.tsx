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
import { ArrowUpRight, Clock3, Globe2, History, Loader2, Network, Radar, Route, Search } from "lucide-react"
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
  loading: () => <p role="status" className="mx-auto max-w-5xl rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">正在准备查询结果…</p>,
})

const examples = [
  { value: 'porkbun.com', type: 'domain', title: '域名', hint: '注册商、到期时间与报价', Icon: Globe2 },
  { value: '8.8.8.8', type: 'ip', title: 'IP / CIDR', hint: '地址范围与所属组织', Icon: Network },
  { value: 'AS15169', type: 'asn', title: 'ASN', hint: '自治系统注册信息', Icon: Route },
]

function HistoryRow({ item, onSelect }: { item: HistoryItem; onSelect: () => void }) {
  return <button className="history-row" type="button" onClick={onSelect}>
    <span className="min-w-0"><span className="block truncate font-semibold">{item.query}</span><span className="text-xs text-muted-foreground">{item.type === 'domain' ? '域名' : item.type.toUpperCase()}</span></span>
    <span className="shrink-0 text-xs text-muted-foreground">{new Date(item.timestamp).toLocaleDateString('zh-CN')}</span>
  </button>
}
function HistoryEmpty() {
  return <div className="history-empty">
    <History size={26} strokeWidth={1.5} aria-hidden="true" />
    <p className="mt-3 text-sm font-medium text-foreground">暂无查询记录</p>
    <p className="mt-1 text-xs text-muted-foreground">查询后，你可以在这里再次打开结果。</p>
  </div>
}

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
    <main id="main-content" className="page-width flex-1 py-5 sm:py-8 lg:py-10">
      <section className={isCompact ? 'search-strip' : 'survey-hero'} aria-label="注册信息查询">
        {!isCompact && <>
          <div className="hero-map" aria-hidden="true" />
          <div className="hero-intro">
            <span className="protocol-label"><Radar size={15} /> RDAP 优先</span>
            <h1>Whois 查询</h1>
            <p>查询域名、IP 与自治系统的注册信息，<br className="hidden sm:block" />按域名当前注册商查看参考报价。</p>
          </div>
        </>}
        <div className="search-position"><WhoisForm onSubmit={handleQuery} loading={loading} defaultValue={activeQuery} /></div>
      </section>
      {!isCompact && <div className="home-sections">
        <section aria-labelledby="examples-title">
          <h2 id="examples-title" className="section-heading"><Search />查询示例</h2>
          <div className="example-list">{examples.map(({ value, title, type, Icon, hint }) =>
            <button type="button" key={value} className="example-row" aria-label={value} onClick={() => void handleQuery(value, type)}>
              <span className="example-icon"><Icon size={19} strokeWidth={1.7} /></span>
              <span className="min-w-0 flex-1"><span className="flex items-baseline gap-2"><strong>{value}</strong><small>{title}</small></span><span className="block text-xs text-muted-foreground">{hint}</span></span>
              <ArrowUpRight size={16} className="text-muted-foreground" />
            </button>)}
          </div>
        </section>
        <section aria-labelledby="recent-title">
          <div className="flex items-center justify-between gap-2"><h2 id="recent-title" className="section-heading"><Clock3 />最近查询</h2>
            <button type="button" onClick={openHistory} className="text-xs font-medium text-primary hover:underline">查看历史</button>
          </div>
          {history.length ? <div className="example-list">{history.slice(0, 3).map(item => <HistoryRow key={item.query} item={item} onSelect={() => reopen(item)} />)}</div> : <HistoryEmpty />}
          <p className="mt-3 text-xs text-muted-foreground">仅在此设备保存最近 20 条记录。</p>
        </section>
      </div>}
      {loading && <div role="status" className="quiet-surface mt-5 flex items-center gap-4 rounded-xl p-6"><Loader2 size={22} className="animate-spin text-primary" /><span className="min-w-0 break-all">正在查询 <strong>{activeQuery}</strong></span></div>}
      {!loading && currentResult && <WhoisResult key={`${currentResult.query}-${currentResult.timestamp}`} data={currentResult} />}
    </main>
    <HistoryPanel open={showHistory} onClose={() => setShowHistory(false)} history={history} activeQuery={activeQuery} onSelect={reopen} />
  </LayoutWrapper>
}
