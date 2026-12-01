"use client"

import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { Clock3, Globe2, History, Network, Server, Trash2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { EASE_APPLE } from "@/lib/motion"
import { cn } from "@/lib/utils"

export interface HistoryItem {
  query: string
  type: string
  timestamp: string
}

interface HistoryPanelProps {
  open: boolean
  onClose: () => void
  history: HistoryItem[]
  activeQuery: string
  onSelect: (item: HistoryItem) => void
  onDelete: (item: HistoryItem) => void
  onClear: () => void
}

type Phase = "closed" | "open" | "closing"

/** Keep the native dialog open while it slides out, then close and restore focus. */
const EXIT_DURATION = 280

/** Native modal provides an inert background, focus containment and Escape support. */
export function HistoryPanel({ open, onClose, history, activeQuery, onSelect, onDelete, onClear }: HistoryPanelProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const triggerRef = useRef<HTMLElement | null>(null)
  const previousOverflow = useRef("")
  const exitTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [phase, setPhase] = useState<Phase>("closed")

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (open) {
      if (exitTimer.current) {
        clearTimeout(exitTimer.current)
        exitTimer.current = null
      }
      // Apply the enter state before the first paint of the top layer.
      if (dialog.dataset.state !== "open") dialog.dataset.state = "open"
      if (!dialog.open) {
        triggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
        previousOverflow.current = document.body.style.overflow
        dialog.showModal()
        document.body.style.overflow = "hidden"
      }
      if (phase !== "open") setPhase("open")
      return
    }

    // Wait for the slide-out before the dialog leaves the top layer.
    if (!dialog.open || phase !== "open") return
    // Start the exit animation in the same frame as the close request.
    dialog.dataset.state = "closing"
    setPhase("closing")
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    exitTimer.current = setTimeout(() => {
      exitTimer.current = null
      if (dialog.open) dialog.close()
      document.body.style.overflow = previousOverflow.current
      setPhase("closed")
      triggerRef.current?.focus()
      triggerRef.current = null
    }, reducedMotion ? 0 : EXIT_DURATION)
  }, [open, phase])

  useEffect(() => () => {
    if (exitTimer.current) clearTimeout(exitTimer.current)
    document.body.style.overflow = previousOverflow.current
  }, [])

  return (
    <dialog ref={dialogRef} id="history-panel" aria-labelledby="history-title" aria-describedby="history-description"
      data-state={phase}
      onCancel={event => { event.preventDefault(); onClose() }}
      onKeyDown={event => {
        if (event.key !== "Tab") return
        // Native dialogs keep the page inert; explicitly wrap the boundary so
        // keyboard focus also stays out of browser chrome during repeated tabs.
        const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]'))
          .filter(control => control.getClientRects().length > 0)
        const first = controls[0]
        const last = controls[controls.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last?.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first?.focus()
        }
      }}
      onClick={event => {
        if (event.target !== event.currentTarget) return
        const bounds = event.currentTarget.getBoundingClientRect()
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose()
      }}
      className="history-panel history-panel-surface fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-80 max-w-[calc(100vw-1.5rem)] border-0 border-l border-border bg-card p-0 text-foreground shadow-2xl sm:w-86">
      <div className="flex h-full flex-col">
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-5">
          <div className="pt-2">
            <h2 id="history-title" className="flex items-center gap-2 text-base font-medium"><Clock3 className="size-4 text-primary" aria-hidden="true" />查询历史</h2>
            <p id="history-description" className="mt-2 text-xs leading-5 text-muted-foreground">最近 20 条查询，仅保存在此设备。</p>
          </div>
          <Button variant="ghost" size="icon" aria-label="关闭历史记录" onClick={onClose} autoFocus><X className="size-4" aria-hidden="true" /></Button>
        </div>
        <nav aria-label="历史查询记录" className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
          <ul className="space-y-1">
            <AnimatePresence initial={false}>
              {history.map(item => {
                const Icon = item.type === "domain" ? Globe2 : item.type === "asn" ? Server : Network
                const active = item.query === activeQuery
                const date = new Date(item.timestamp)
                return (
                  <motion.li
                    key={`${item.type}-${item.query}`}
                    layout
                    initial={{ opacity: 1 }}
                    exit={{ height: 0, opacity: 0, marginTop: 0, transition: { duration: 0.22, ease: EASE_APPLE } }}
                    className="relative overflow-hidden"
                  >
                    <div className="group relative">
                      <button type="button" onClick={() => onSelect(item)} aria-current={active ? "true" : undefined}
                        className={cn("flex min-h-18 w-full items-start gap-3 rounded-xl p-3 pr-10 text-left transition-colors duration-200 hover:bg-accent", active && "bg-accent")}>
                        <Icon className={cn("mt-0.5 size-4 shrink-0", active ? "text-primary" : "text-muted-foreground")} aria-hidden="true" />
                        <span className="min-w-0 flex-1">
                          <span className="block break-all font-mono text-sm leading-5">{item.query}</span>
                          <span className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                            <span className="uppercase">{item.type === "ip" && item.query.includes("/") ? "IP / CIDR" : item.type}</span>
                            {!Number.isNaN(date.valueOf()) && <time dateTime={item.timestamp}>{date.toLocaleDateString("zh-CN", { month: "short", day: "numeric" })}</time>}
                          </span>
                        </span>
                      </button>
                      <button type="button" onClick={() => onDelete(item)} aria-label={`删除历史记录 ${item.query}`} title="删除记录"
                        className="absolute top-2 right-2 flex size-7 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-[opacity,color,background-color,transform] duration-150 hover:bg-background/80 hover:text-destructive focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97] group-hover:opacity-100 motion-reduce:transition-none motion-reduce:active:scale-100 [@media(hover:none)]:opacity-100">
                        <Trash2 aria-hidden="true" className="size-3.5" />
                      </button>
                    </div>
                  </motion.li>
                )
              })}
            </AnimatePresence>
          </ul>
          {!history.length && (
            <div className="flex h-full min-h-64 flex-col items-center justify-center px-5 pb-12 text-center">
              <History className="mb-5 size-7 text-muted-foreground" strokeWidth={1.25} aria-hidden="true" />
              <p className="text-sm font-medium">暂无历史记录</p>
              <p className="mt-2 text-xs leading-6 text-muted-foreground">从一个域名或地址开始，<br />你的最近查询会显示在这里。</p>
            </div>
          )}
        </nav>
        <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-3">
          <p className="text-xs leading-5 text-muted-foreground">无需登录，随时继续探索。</p>
          <button type="button" onClick={onClear} disabled={!history.length} aria-label="清空历史记录"
            className="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-muted-foreground transition-[color,background-color,transform] duration-150 hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 motion-reduce:transition-none motion-reduce:active:scale-100">
            <Trash2 aria-hidden="true" className="size-3.5" />清空
          </button>
        </div>
      </div>
    </dialog>
  )
}
