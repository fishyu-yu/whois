"use client"

import { useLayoutEffect, useRef } from "react"
import { History, Trash2, X } from "lucide-react"
import { queryKind } from "@/components/query-kind"
import { Button } from "@/components/ui/button"
import { HistoryList, type HistoryItem } from "@/components/history-list"
import { useMotionReduced } from "@/lib/motion"
import { cn } from "@/lib/utils"

interface HistoryPanelProps {
  open: boolean
  onClose: () => void
  onClear: () => void
  onDelete: (item: HistoryItem) => void
  history: HistoryItem[]
  activeQuery: string
  onSelect: (item: HistoryItem) => void
}

function useHistoryDialog(open: boolean) {
  const ref = useRef<HTMLDialogElement>(null)
  const release = useRef<(() => void) | null>(null)
  const reduced = useMotionReduced()

  useLayoutEffect(() => () => { release.current?.() }, [])
  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open) {
      if (dialog.open) return // 正在退场的同一个 dialog 就地反向，不重新获取锁和焦点。
      const active = document.activeElement
      const opener = active instanceof HTMLElement && active !== document.body ? active : null
      const overflow = document.body.style.overflow
      dialog.showModal()
      document.body.style.overflow = "hidden"
      release.current = () => {
        release.current = null
        dialog.close()
        document.body.style.overflow = overflow
        const target = opener?.isConnected ? opener : document.querySelector<HTMLElement>('[aria-controls="history-panel"]')
        target?.focus({ preventScroll: true })
      }
      return
    }
    if (!dialog.open) return

    // 读取本次样式提交产生的真实过渡（含 ::backdrop），不猜测反向动画的时长。
    const exits = reduced ? [] : dialog.getAnimations({ subtree: true }).filter(animation =>
      animation instanceof CSSTransition && ["transform", "opacity"].includes(animation.transitionProperty)
    )
    if (!exits.length) { release.current?.(); return }
    let cancelled = false
    void Promise.allSettled(exits.map(animation => animation.finished)).then(() => {
      if (!cancelled) release.current?.()
    })
    return () => { cancelled = true }
  }, [open, reduced])
  return ref
}

function liveButtons(dialog: HTMLDialogElement) {
  return Array.from(dialog.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"))
    .filter(button => !button.closest("[inert]") && button.getClientRects().length > 0)
}

export function HistoryPanel({ open, onClose, onClear, onDelete, history, activeQuery, onSelect }: HistoryPanelProps) {
  const dialogRef = useHistoryDialog(open)
  const closeRef = useRef<HTMLButtonElement>(null)

  function deleteItem(item: HistoryItem, button: HTMLButtonElement) {
    if (!open || !dialogRef.current) return
    const buttons = liveButtons(dialogRef.current).filter(control => control.hasAttribute("data-history-delete"))
    const index = buttons.indexOf(button)
    // 在行变为 inert 前移交焦点；删尾行则回到上一条，删完则回到关闭。
    const next = buttons[index + 1] ?? buttons[index - 1] ?? closeRef.current
    next?.focus()
    onDelete(item)
  }

  return <dialog ref={dialogRef} id="history-panel" aria-labelledby="history-title" aria-describedby="history-description"
    data-closing={!open || undefined}
    onCancel={event => { event.preventDefault(); if (open) onClose() }}
    onKeyDown={event => {
      if (event.key !== "Tab") return
      const buttons = liveButtons(event.currentTarget)
      const first = buttons[0]
      const last = buttons[buttons.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault(); last?.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first?.focus()
      }
    }}
    onClick={event => {
      if (!open || event.target !== event.currentTarget) return
      const { left, top, right, bottom } = event.currentTarget.getBoundingClientRect()
      if (event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom) onClose()
    }}
    className="history-panel fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-82 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-l-2xl border-0 border-l border-border bg-card p-0 text-foreground shadow-xl sm:w-92">
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-3 border-b border-border bg-muted/70 px-4 py-4 sm:px-5 sm:py-5">
        <div className="flex min-w-0 items-start gap-3 pt-1">
          <span className="lookup-glyph"><History className="size-4" aria-hidden="true" /></span>
          <div className="min-w-0">
            <h2 id="history-title" className="text-base font-semibold">查询历史</h2>
            <p id="history-description" className="mt-1.5 text-xs leading-5 text-muted-foreground">最近 20 条查询，仅保存在此设备。</p>
          </div>
        </div>
        <Button ref={closeRef} type="button" variant="ghost" size="icon" aria-label="关闭历史记录" onClick={() => { if (open) onClose() }} autoFocus><X className="size-4" aria-hidden="true" /></Button>
      </div>
      <nav aria-label="历史查询记录" className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
        <HistoryList history={history} empty={<div className="flex min-h-64 flex-col items-center justify-center px-5 text-center">
          <span className="lookup-glyph mb-4"><History className="size-5" strokeWidth={1.5} aria-hidden="true" /></span>
          <p className="text-sm font-medium">暂无历史记录</p>
          <p className="mt-2 text-xs leading-6 text-muted-foreground">查询过的域名、IP 或 ASN 会显示在这里。</p>
        </div>}>
          {item => {
            const { label, Icon } = queryKind(item.type, item.query)
            const active = item.query === activeQuery
            const date = new Date(item.timestamp)
            return <div className={cn("flex items-center gap-1 rounded-lg pr-1 focus-within:bg-accent", active && "bg-accent")}>
              <button type="button" onClick={() => { if (open) onSelect(item) }} aria-current={active ? "true" : undefined}
                className="flex min-h-16 min-w-0 flex-1 items-center gap-2.5 rounded-lg p-2.5 text-left focus-visible:outline-offset-[-2px]">
                <span className="lookup-glyph"><Icon className="size-4" strokeWidth={1.6} aria-hidden="true" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-mono text-sm leading-5 wrap-anywhere">{item.query}</span>
                  <span className="mt-1 flex flex-wrap items-center justify-between gap-x-2 text-xs text-quiet">
                    <span>{label}</span>
                    {!Number.isNaN(date.valueOf()) && <time dateTime={item.timestamp}>{date.toLocaleDateString("zh-CN", { month: "short", day: "numeric" })}</time>}
                  </span>
                </span>
              </button>
              <button type="button" data-history-delete="" aria-label={`删除 ${item.query}`} title={`删除 ${item.query}`} onClick={event => deleteItem(item, event.currentTarget)}
                className="grid size-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:text-destructive focus-visible:text-destructive focus-visible:outline-offset-[-2px]">
                <Trash2 aria-hidden="true" className="size-3.5" strokeWidth={1.5} />
              </button>
            </div>
          }}
        </HistoryList>
      </nav>
      {history.length > 0 && <div className="border-t border-border px-4 py-1.5">
        <button type="button" className="min-h-11 rounded-lg px-2 text-xs text-muted-foreground hover:text-destructive focus-visible:text-destructive"
          onClick={() => { if (open) { closeRef.current?.focus(); onClear() } }}>清空历史记录</button>
      </div>}
    </div>
  </dialog>
}
