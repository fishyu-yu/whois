/**
 * 文件：src/components/whois-form.tsx
 * 用途：Whois 查询表单组件，负责输入、类型识别与提交
 * 作者：Ryan
 * 创建日期：2025-09-25
 * 修改记录：
 * - 2025-09-25：添加中文文件头与 JSDoc 注释
 * - 2025-12-15: 重构为现代 UI 风格
 */
"use client"

import { useState, useEffect, useMemo, useRef, type RefObject } from "react"
import { useMotionReduced } from "@/lib/motion"
import { SearchLayout } from "@/components/search-layout"
import { Search, AlertCircle, Ellipsis, ChevronRight, CornerDownLeft } from "lucide-react"
import { BorderBeam } from "@/components/magicui/border-beam"
import { GridPattern } from "@/components/magicui/grid-pattern"
import { queryKind } from "@/components/query-kind"
import { detectQueryType } from "@/lib/query-utils"
import { normalizeQueryInput } from "@/lib/query-path"
import { validateDomain } from "@/lib/domain-utils"
export { detectQueryType } from "@/lib/query-utils"

const examples = [
  { value: 'baidu.com', type: 'domain' },
  { value: '8.8.8.8', type: 'ip' },
  { value: 'AS15169', type: 'asn' },
] as const

const gridSquares = [[0, 6], [2, 0], [4, 2], [5, 7], [7, 1], [8, 5], [10, 4]] as const

interface WhoisFormProps {
  onSubmit: (query: string, type: string, dataSource?: string) => void
  loading: boolean
  showExamples: boolean
  defaultValue?: string
  inputRef: RefObject<HTMLInputElement | null>
}

export function WhoisForm({ onSubmit, loading, showExamples, defaultValue, inputRef }: WhoisFormProps) {
  const reduced = useMotionReduced()
  const [query, setQuery] = useState(defaultValue || "")
  const [submission, setSubmission] = useState(0)
  const { normalizedQuery, detectedType, isNormalizedSubdomain } = useMemo(() => {
    const normalizedQuery = normalizeQueryInput(query)
    const detectedType = detectQueryType(normalizedQuery)
    const domainValidation = detectedType === "domain" ? validateDomain(query.trim().replace(/^\//, "")) : null
    return { normalizedQuery, detectedType, isNormalizedSubdomain: domainValidation?.type === "subdomain" }
  }, [query])
  const [isComposing, setIsComposing] = useState(false)
  const composingRef = useRef(false)
  const hasQuery = Boolean(query.trim())
  const isValid = hasQuery && detectedType !== "unknown"
  const showError = hasQuery && !isValid && !isComposing

  useEffect(() => {
    if (defaultValue !== undefined) setQuery(defaultValue)
  }, [defaultValue])

  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.keyCode === 229 || composingRef.current) return
      const isSlash = event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey
      const isCommandK = event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey
      if (!isSlash && !isCommandK) return

      // Leave typing and keyboard controls owned by existing editors and popovers alone.
      const target = event.target instanceof Element ? event.target : document.activeElement
      if (target?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="searchbox"], [role="combobox"]')) return
      if (document.querySelector('dialog[open], [role="dialog"][aria-modal="true"], [role="menu"][data-state="open"], [role="listbox"]')) return
      event.preventDefault()
      inputRef.current?.focus()
    }
    document.addEventListener("keydown", focusSearch)
    return () => document.removeEventListener("keydown", focusSearch)
  }, [inputRef])

  const submit = (value: string, type: string) => {
    setSubmission(previous => previous + 1)
    onSubmit(value, type, "auto")
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (composingRef.current) return
    if (!isValid) {
      inputRef.current?.focus()
      return
    }
    submit(normalizedQuery, detectedType)
  }

  return (
    <>
      <SearchLayout expanded={showExamples} reduced={reduced}>
        <form role="search" aria-busy={loading} onSubmit={handleSubmit} className="home-step step-search">
          <label htmlFor="whois-query" className="sr-only">域名、IP 或 ASN</label>
          <div className="query-input" data-invalid={showError || undefined}>
            {loading && <BorderBeam key={submission} />}
            <Search aria-hidden="true" strokeWidth={1.65} className="size-4 shrink-0 sm:size-5" />
            <input id="whois-query" type="text" ref={inputRef} aria-keyshortcuts="/ Control+k Meta+k"
              onCompositionStart={() => { composingRef.current = true; setIsComposing(true) }}
              onCompositionEnd={() => { composingRef.current = false; setIsComposing(false) }}
              onKeyDown={event => { if (event.key === "Enter" && (composingRef.current || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229)) event.preventDefault() }}
              value={query} onChange={event => setQuery(event.target.value)}
              aria-invalid={showError} aria-describedby={showError ? 'query-error' : isNormalizedSubdomain ? 'query-domain-hint' : undefined}
              placeholder="域名 / IP / ASN" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
              className="min-h-11 min-w-0 flex-1 bg-transparent font-mono text-base" />
            <button type="submit" aria-label="开始查询" disabled={showError || isComposing} className="query-submit">
              <span className="submit-face" aria-hidden="true">
                <span className="inline-flex items-center gap-1.5">查询<CornerDownLeft className="hidden size-3.5 sm:block" /></span>
                <Ellipsis className="size-5" />
              </span>
            </button>
          </div>
          {showError && <p id="query-error" role="alert" className="input-note"><AlertCircle size={15} aria-hidden="true" />请输入有效的域名、IP / CIDR 或 ASN（1–4294967295）。</p>}
          {isNormalizedSubdomain && <p id="query-domain-hint" aria-live="polite" className="input-note">将查询注册域名 {normalizedQuery}（已自动移除子域名）</p>}
          {showExamples && <p className="lookup-shortcut" aria-hidden="true"><kbd>/</kbd> 聚焦查询框</p>}
        </form>
      </SearchLayout>
      {showExamples && <div role="group" aria-labelledby="lookup-examples-title" className="lookup-examples home-step step-examples">
        <div className="lookup-map" aria-hidden="true"><GridPattern className="lookup-grid" cell={28} squares={gridSquares} /></div>
        <h2 id="lookup-examples-title" className="text-base font-semibold">查询示例</h2>
        <ul className="lookup-examples-list mt-4" role="list">
          {examples.map(({ value, type }) => {
            const { label, Icon } = queryKind(type, value)
            return <li key={value}>
              <button type="button" className="example-button" aria-labelledby={`example-value-${type}`} aria-describedby={`example-kind-${type}`} onClick={event => {
                setQuery(value)
                // 键盘操作需移交焦点；触屏点按不主动唤起软键盘。
                if (event.detail === 0) inputRef.current?.focus({ preventScroll: true })
                submit(value, type)
              }}>
                <span className="lookup-glyph"><Icon aria-hidden="true" strokeWidth={1.6} className="size-4" /></span>
                <span className="min-w-0 flex-1">
                  <span id={`example-kind-${type}`} className="block text-xs text-muted-foreground">{label}</span>
                  <span id={`example-value-${type}`} className="block font-mono text-sm font-medium wrap-anywhere">{value}</span>
                </span>
                <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-signal" />
              </button>
            </li>
          })}
        </ul>
      </div>}
    </>
  )
}
