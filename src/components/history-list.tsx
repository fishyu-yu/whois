"use client"

import type { ReactNode } from "react"
import { AnimatePresence, motion, useIsPresent } from "framer-motion"
import { MOTION_EASE, useMotionReduced } from "@/lib/motion"
import "@/app/history-motion.css"

export interface HistoryItem {
  query: string
  type: string
  timestamp: string
}

interface HistoryListProps {
  history: HistoryItem[]
  limit?: number
  className?: string
  empty: ReactNode
  children: (item: HistoryItem) => ReactNode
}

const collapsed = { height: 0, opacity: 0 }
const expanded = { height: "auto", opacity: 1 }

function HistoryRow({ children, reduced, placeholder = false }: { children: ReactNode; reduced: boolean; placeholder?: boolean }) {
  const present = useIsPresent()
  return <motion.li
    role={placeholder ? "presentation" : undefined}
    inert={!present} aria-hidden={!present || undefined}
    initial={reduced ? false : collapsed} animate={expanded} exit={collapsed}
    transition={{ type: "tween", duration: reduced ? 0 : 0.22, ease: MOTION_EASE }}
    className={`history-motion-row min-w-0 overflow-hidden${placeholder ? "" : " rounded-lg hover:bg-accent motion-safe:transition-colors"}`}
  >{children}</motion.li>
}

export function HistoryList({ history, limit, className, empty, children }: HistoryListProps) {
  const items = history.slice(0, limit)
  const reduced = useMotionReduced()

  // 保持同一个列表：退出行在原来的位置收起，空态也参与高度过渡。
  return <ul className={className} role={items.length ? "list" : "presentation"}>
    <AnimatePresence initial={false} mode="sync">
      {items.length ? items.map(item => (
        <HistoryRow key={`${item.type}:${item.query}`} reduced={reduced}>{children(item)}</HistoryRow>
      )) : <HistoryRow key="empty" reduced={reduced} placeholder>{empty}</HistoryRow>}
    </AnimatePresence>
  </ul>
}
