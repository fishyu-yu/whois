/** 首页和分享链接使用同一个查询表单与请求序列。 */
"use client"

import { useState, useEffect, useRef, useCallback, type ReactNode } from "react"
import { AnimatePresence, motion, useIsPresent } from "framer-motion"
import { usePathname } from "next/navigation"
import dynamic from "next/dynamic"
import { Radio } from "lucide-react"
import { MOTION_EASE, useMotionReduced } from "@/lib/motion"
import { WhoisForm } from "@/components/whois-form"
import { QuerySkeleton } from "@/components/query-skeleton"
import { LayoutWrapper } from "@/components/layout-wrapper"
import { Header } from "@/components/header"
import { HistoryPanel } from "@/components/history-panel"
import type { HistoryItem } from "@/components/history-list"
import { RecentLookups } from "@/components/recent-lookups"
import { detectQueryType } from "@/lib/query-utils"
import { normalizeQueryInput, queryFromPath, queryPath } from "@/lib/query-path"
import { cn } from "@/lib/utils"

interface WhoisData {
  query: string
  type: string
  result: any
  timestamp: string
}

const HISTORY_STORAGE_KEY = "whois_history"
const WhoisResult = dynamic(() => import("@/components/whois-result").then(module => module.WhoisResult))

function updateURLPath(query: string, mode: "push" | "replace") {
  const path = queryPath(query)
  if (window.location.pathname !== path) {
    window.history[mode === "push" ? "pushState" : "replaceState"](null, "", path)
  }
}

/** 退场的旧内容仍可见一瞬，但不再接收焦点或操作。 */
function QueryStage({ children, loading = false }: { children: ReactNode; loading?: boolean }) {
  const present = useIsPresent()
  const reduced = useMotionReduced()
  return <motion.div className="mt-5 sm:mt-6" inert={!present} aria-hidden={!present || undefined}
    initial={loading && !reduced ? { opacity: 0 } : false} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
    transition={{ duration: reduced ? 0 : 0.15, ease: MOTION_EASE }}>
    {children}
  </motion.div>
}

export function QueryPage() {
  const pathname = usePathname()
  const [currentResult, setCurrentResult] = useState<WhoisData | null>(null)
  const [loading, setLoading] = useState(false)
  const [activeQuery, setActiveQuery] = useState("")
  const [history, setHistory] = useState<HistoryItem[]>([])
  const [showHistory, setShowHistory] = useState(false)
  const [hasQueried, setHasQueried] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const handledQuery = useRef("")
  const requestId = useRef(0)
  const activeRequest = useRef<AbortController | null>(null)
  const pathQuery = normalizeQueryInput(queryFromPath(pathname))
  const isCompact = Boolean(pathQuery) || loading || Boolean(currentResult)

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
      // eslint-disable-next-line react-hooks/exhaustive-deps
      requestId.current++
      handledQuery.current = ""
      activeRequest.current?.abort()
    }
  }, [])

  const changeHistory = useCallback((update: (previous: HistoryItem[]) => HistoryItem[]) => {
    setHistory(previous => {
      const next = update(previous)
      try { localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next)) } catch {}
      return next
    })
  }, [])

  const handleQuery = useCallback(async (input: string, type: string, dataSource = "auto", mode: "push" | "replace" = "push") => {
    const query = normalizeQueryInput(input)
    const id = ++requestId.current
    activeRequest.current?.abort()
    const controller = new AbortController()
    activeRequest.current = controller
    handledQuery.current = query
    const addHistory = (item: HistoryItem) => changeHistory(previous =>
      [item, ...previous.filter(h => !(h.query === item.query && h.type === item.type))].slice(0, 20))
    updateURLPath(query, mode)
    setHasQueried(true)
    setActiveQuery(query)
    setLoading(true)
    // 结果模块和查询同时加载，慢速网络下也不在骨架和结果之间插入空白页。
    const presentationReady = import("@/components/whois-result").catch(() => {})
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
      await presentationReady
      if (id === requestId.current) {
        setLoading(false)
        activeRequest.current = null
      }
    }
  }, [changeHistory])

  useEffect(() => {
    if (pathQuery) {
      if (pathQuery !== handledQuery.current) void handleQuery(pathQuery, detectQueryType(pathQuery), "auto", "replace")
    } else {
      requestId.current++
      activeRequest.current?.abort()
      activeRequest.current = null
      handledQuery.current = ""
      setActiveQuery("")
      setCurrentResult(null)
      setLoading(false)
    }
  }, [pathQuery, handleQuery])

  const reopen = (item: HistoryItem) => { setShowHistory(false); void handleQuery(item.query, item.type) }
  const openHistory = () => setShowHistory(true)
  const focusSearch = () => inputRef.current?.focus()

  return <LayoutWrapper>
    <Header isHome={!isCompact} onHistoryClick={openHistory} onFocusSearch={focusSearch} />
    <main id="main-content" data-entrance={(!hasQueried && !isCompact) || undefined} className={cn("lookup-main page-width flex-1", isCompact && "lookup-main-compact")}>
      <section aria-label="注册信息查询" className={cn("lookup-shell", isCompact && "lookup-shell-compact")}>
        {!isCompact && <div className="lookup-intro">
          <div className="home-step">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full bg-accent px-3 py-1.5 text-xs font-medium text-signal">
              <Radio aria-hidden="true" className="size-3.5" /> WHOIS / RDAP
            </p>
            <h1 className="lookup-title font-display">Whois 查询</h1>
          </div>
          <p className="lookup-description home-step step-description">查询域名、IP、CIDR 网段与 ASN 的公开注册信息，查看当前域名注册商的参考价。</p>
        </div>}
        <WhoisForm onSubmit={handleQuery} inputRef={inputRef} loading={loading} defaultValue={activeQuery} showExamples={!isCompact} />
      </section>
      {!isCompact && <RecentLookups history={history} onSelect={reopen} onShowHistory={openHistory} />}
      {isCompact && <AnimatePresence mode="wait">
        {loading || !currentResult ? <QueryStage key="loading" loading>
          <QuerySkeleton query={activeQuery || pathQuery} />
        </QueryStage> : <QueryStage key={`${currentResult.query}-${currentResult.timestamp}`}>
          <WhoisResult data={currentResult} onRetry={event => {
            if (event.detail === 0) focusSearch()
            void handleQuery(currentResult.query, currentResult.type, 'auto', 'replace')
          }} />
        </QueryStage>}
      </AnimatePresence>}
    </main>
    <HistoryPanel open={showHistory} onClose={() => setShowHistory(false)} history={history} activeQuery={activeQuery} onSelect={reopen}
      onClear={() => changeHistory(() => [])} onDelete={item => changeHistory(previous => previous.filter(h => h.query !== item.query || h.type !== item.type))} />
  </LayoutWrapper>
}
