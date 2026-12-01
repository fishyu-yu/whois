"use client"

import { AnimatePresence, motion } from "framer-motion"
import { AlertCircle, Check, Copy } from "lucide-react"
import { EASE_APPLE } from "@/lib/motion"
import { cn } from "@/lib/utils"

export type CopyFeedbackState = "idle" | "copied" | "failed"

interface CopyFeedbackIconProps {
  state: CopyFeedbackState
  className?: string
}

/**
 * 复制反馈图标：旧图标柔和缩小淡出，新图标缩放淡入。
 * 三种状态绝对定位在同一格，按钮宽度不会因切换而跳动。
 */
export function CopyFeedbackIcon({ state, className }: CopyFeedbackIconProps) {
  const Icon = state === "copied" ? Check : state === "failed" ? AlertCircle : Copy

  return (
    <span aria-hidden="true" className={cn("relative flex size-4 shrink-0 items-center justify-center [&_svg]:size-4", className)}>
      <AnimatePresence initial={false}>
        <motion.span
          key={state}
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.7 }}
          transition={{ duration: 0.16, ease: EASE_APPLE }}
          className={cn(
            "absolute inset-0 flex items-center justify-center",
            state === "copied" && "text-emerald-600 dark:text-emerald-400",
            state === "failed" && "text-destructive"
          )}
        >
          <Icon />
        </motion.span>
      </AnimatePresence>
    </span>
  )
}
