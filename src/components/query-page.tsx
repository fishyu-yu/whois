/**
 * 首页和分享链接共用的查询页面。保留 URL、查询规范化与本地历史的数据流。
 */
"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { usePathname } from "next/navigation"
import dynamic from "next/dynamic"
import { AnimatePresence, motion, useAnimationControls } from "framer-motion"
import { WhoisForm } from "@/components/whois-form"
import { LayoutWrapper } from "@/components/layout-wrapper"
import { Header } from "@/components/header"
import { HistoryPanel, type HistoryItem } from "@/components/history-panel"
import { WhoisResultSkeleton } from "@/components/whois-result-skeleton"
import { ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"
import { EASE_APPLE, SPRING_DAMPED } from "@/lib/motion"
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
  loading: () => <WhoisResultSkeleton />,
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
  const hasHistory = history.length > 0
  // 搜索框在首页与结果页之间共用同一个元素；进入结果态时补一个轻微的
  // 缩放落定，让“滑移”带出被顶部栏收起的物理感。
  const searchBarControls = useAnimationControls()

  useEffect(() => {
    if (!isCompact) return
    void searchBarControls.start({
      scale: [0.985, 1],
      transition: { duration: 0.36, ease: EASE_APPLE },
    })
  }, [isCompact, searchBarControls])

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
  const deleteHistoryItem = useCallback((item: HistoryItem) => {
    setHistory(previous => {
      const next = previous.filter(entry => !(entry.query === item.query && entry.type === item.type))
      try { localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next)) } catch {}
      return next
    })
  }, [])
  const clearHistory = useCallback(() => {
    setHistory([])
    try { localStorage.removeItem(HISTORY_STORAGE_KEY) } catch {}
  }, [])

  return <LayoutWrapper>
    <Header onHistoryClick={openHistory} />
    <main id="main-content" className={cn(
      "scroll-mt-13",
      isCompact
        ? "page-width flex-1 py-6 sm:py-8"
        : "mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 sm:px-6",
      !isCompact && (hasHistory ? "pt-20 pb-16 sm:pt-28" : "pb-[14vh]")
    )}>
      <section aria-label="注册信息查询" className={cn("mx-auto w-full max-w-xl", !isCompact && !hasHistory && "my-auto")}>
        {!isCompact && <div className="mb-8 text-center">
          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: EASE_APPLE }}
            className="font-display text-[40px] leading-[1.1] font-semibold tracking-[-0.03em] sm:text-5xl"
          >Whois 查询</motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: EASE_APPLE, delay: 0.05 }}
            className="mx-auto mt-4 max-w-sm text-[17px] leading-relaxed text-balance text-quiet sm:max-w-none"
          >查询域名、IP 与自治系统信息，实时获取参考报价。</motion.p>
        </div>}
        <motion.div layout layoutId="whois-search-bar" transition={SPRING_DAMPED} className="relative z-10">
          <motion.div animate={searchBarControls}>
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, ease: EASE_APPLE, delay: 0.1 }}
            >
              <WhoisForm onSubmit={handleQuery} loading={loading} defaultValue={activeQuery} />
            </motion.div>
          </motion.div>
        </motion.div>
        {!isCompact && <motion.div
          role="group"
          aria-label="查询示例"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, ease: EASE_APPLE, delay: 0.15 }}
          className="mt-2 flex flex-wrap items-center justify-center gap-x-1.5 font-mono text-[13px] text-quiet"
        >
          <span>示例：</span>
          {examples.map(({ value, type }, index) => (
            <span key={value} className="inline-flex items-center gap-1.5">
              {index > 0 && <span aria-hidden="true">·</span>}
              <button type="button" className="min-h-8 rounded-sm px-0.5 hover:text-foreground focus-visible:text-foreground" onClick={() => void handleQuery(value, type)}>{value}</button>
            </span>
          ))}
        </motion.div>}
      </section>
      {/* 没有历史记录时不占位，让 Hero 保持居中偏上。 */}
      {!isCompact && hasHistory && <section aria-labelledby="recent-title" className="history-reveal mx-auto mt-16 w-full max-w-xl">
        <h2 id="recent-title" className="text-center text-sm font-medium">最近查询</h2>
        <ul className="mt-3">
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
        </ul>
      </section>}
      <AnimatePresence mode="wait" initial={false}>
        {loading ? (
          <motion.div
            key="loading"
            className="mt-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.15, ease: EASE_APPLE } }}
            transition={{ duration: 0.24, delay: 0.1, ease: EASE_APPLE }}
          >
            <p role="status" className="mb-3 flex items-center gap-2 px-1 text-xs leading-5 text-muted-foreground">
              <span aria-hidden="true" className="relative flex size-1.5 shrink-0">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-status-ok opacity-60 motion-reduce:animate-none" />
                <span className="relative inline-flex size-1.5 rounded-full bg-status-ok" />
              </span>
              <span>正在查询 <span className="font-mono wrap-anywhere">{activeQuery}</span></span>
            </p>
            <WhoisResultSkeleton type={detectQueryType(activeQuery)} />
          </motion.div>
        ) : currentResult ? (
          <motion.div
            key={`result-${currentResult.query}-${currentResult.timestamp}`}
            className="mt-6"
            initial={false}
            exit={{ opacity: 0, transition: { duration: 0.15, ease: EASE_APPLE } }}
          >
            <WhoisResult key={`${currentResult.query}-${currentResult.timestamp}`} data={currentResult} />
          </motion.div>
        ) : null}
      </AnimatePresence>
    </main>
    <HistoryPanel open={showHistory} onClose={() => setShowHistory(false)} history={history} activeQuery={activeQuery} onSelect={reopen} onDelete={deleteHistoryItem} onClear={clearHistory} />
  </LayoutWrapper>
}
