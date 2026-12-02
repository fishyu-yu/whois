"use client"

import { useEffect, useRef, useState } from 'react'
import { Check, Copy, Server } from 'lucide-react'

export function useCopyFeedback() {
  const [status, setStatus] = useState<'idle' | 'copied' | 'error'>('idle')
  const attempt = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => {
    attempt.current++
    clearTimeout(timer.current)
  }, [])

  async function copy(text: string) {
    const current = ++attempt.current
    clearTimeout(timer.current)
    setStatus('idle')
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      if (current === attempt.current) setStatus('error')
      return
    }
    // A slower write must not override a retry or start a timer after unmount.
    if (current !== attempt.current) return
    setStatus('copied')
    timer.current = setTimeout(() => setStatus('idle'), 1500)
  }

  return { status, copy }
}

export function CopyFeedbackIcon({ copied }: { copied: boolean }) {
  return <span aria-hidden="true" data-copied={copied} className="result-copy-icon inline-grid size-4 shrink-0">
    <Copy className="col-start-1 row-start-1 size-full" />
    <Check className="col-start-1 row-start-1 size-full text-green-700 dark:text-green-400" />
  </span>
}

export function DnsCopyRow({ value }: { value: string }) {
  const { status, copy } = useCopyFeedback()
  const failed = status === 'error'
  return <div className="flex min-w-0 flex-col rounded-lg bg-muted/60">
    <button type="button" aria-label={`复制 DNS 服务器 ${value}`} disabled={!value}
      onClick={() => void copy(value)}
      className="flex min-h-11 w-full min-w-0 flex-1 items-center gap-2 rounded-lg px-3 py-2.5 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
      <Server aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="min-w-0 whitespace-pre-wrap break-all font-mono text-xs leading-5">{value}</span>
      <span data-export-ignore className="ml-auto inline-flex shrink-0 items-center pt-0.5 text-muted-foreground">
        <CopyFeedbackIcon copied={status === 'copied'} />
      </span>
    </button>
    <span data-export-ignore role="status" className={failed ? 'block px-3 pb-2 text-xs text-destructive' : 'sr-only'}>
      {failed ? '复制失败，请允许剪贴板访问后重试。' : status === 'copied' ? `${value} 已复制到剪贴板` : ''}
    </span>
  </div>
}
