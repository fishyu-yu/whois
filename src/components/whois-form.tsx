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

import { useState, useEffect, useMemo, useRef } from "react"
import { Search, Loader2, AlertCircle, CornerDownLeft } from "lucide-react"
import { detectQueryType } from "@/lib/query-utils"
import { normalizeQueryInput } from "@/lib/query-path"
import { validateDomain } from "@/lib/domain-utils"
export { detectQueryType } from "@/lib/query-utils"

interface WhoisFormProps {
  onSubmit: (query: string, type: string, dataSource?: string) => void
  loading: boolean
  defaultValue?: string
}

export function WhoisForm({ onSubmit, loading, defaultValue }: WhoisFormProps) {
  const [query, setQuery] = useState(defaultValue || "")
  const { normalizedQuery, detectedType, isNormalizedSubdomain } = useMemo(() => {
    const normalizedQuery = normalizeQueryInput(query)
    const detectedType = detectQueryType(normalizedQuery)
    const domainValidation = detectedType === "domain" ? validateDomain(query.trim().replace(/^\//, "")) : null
    return { normalizedQuery, detectedType, isNormalizedSubdomain: domainValidation?.type === "subdomain" }
  }, [query])
  const [isComposing, setIsComposing] = useState(false)
  const composingRef = useRef(false)
  const inputRef = useRef<HTMLInputElement>(null)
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
  }, [])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (composingRef.current || !isValid) return
    onSubmit(normalizedQuery, detectedType, "auto")
  }

  return (
    <form role="search" aria-busy={loading} onSubmit={handleSubmit}>
      <label htmlFor="whois-query" className="sr-only">域名、IP 或 ASN</label>
      <div className="query-input" data-invalid={showError || undefined}>
        <Search aria-hidden="true" className="size-5 shrink-0" />
        <input id="whois-query" type="text" ref={inputRef} aria-keyshortcuts="/ Control+k Meta+k"
          onCompositionStart={() => { composingRef.current = true; setIsComposing(true) }}
          onCompositionEnd={() => { composingRef.current = false; setIsComposing(false) }}
          onKeyDown={event => { if (event.key === "Enter" && (composingRef.current || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229)) event.preventDefault() }} value={query} onChange={event => setQuery(event.target.value)}
          aria-invalid={showError} aria-describedby={showError ? 'query-error' : isNormalizedSubdomain ? 'query-domain-hint' : undefined}
          placeholder="输入域名、IP 地址或 ASN" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
          className="h-12 min-w-0 flex-1 bg-transparent text-base outline-none" />
        <button type="submit" aria-label="开始查询" disabled={!isValid || isComposing} className="query-submit">
          查询 {loading ? <Loader2 className="size-4 animate-spin" /> : <CornerDownLeft className="hidden size-4 sm:inline" />}
        </button>
      </div>
      {showError && <p id="query-error" role="alert" className="input-note"><AlertCircle size={15} />请输入有效的域名、IP / CIDR 或 ASN（1–4294967295）。</p>}
      {isNormalizedSubdomain && <p id="query-domain-hint" aria-live="polite" className="input-note">将查询注册域名 {normalizedQuery}（已自动移除子域名）</p>}
    </form>
  )
}
