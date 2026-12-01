/**
 * 文件：src/components/theme-toggle.tsx
 * 用途：提供主题切换的下拉按钮，支持浅色/深色/系统
 * 作者：Ryan
 * 创建日期：2025-09-25
 * 修改记录：
 * - 2025-09-25：添加中文文件头与 JSDoc 注释
 * - 2026-12-01：按输入方式区分焦点反馈，指针关闭菜单后不再残留焦点框
 */
"use client"

import * as React from "react"
import { AnimatePresence, motion } from "framer-motion"
import { Check, Monitor, Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"

import { Button } from "@/components/ui/button"
import { EASE_APPLE } from "@/lib/motion"
import { cn } from "@/lib/utils"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

/**
 * ThemeToggle 主题切换组件
 * 提供浅色/深色/系统三种主题选择
 * @returns JSX.Element
 */
export function ThemeToggle() {
  /** 来自 next-themes 的 setTheme，用于设置当前主题 */
  const { setTheme, theme, resolvedTheme } = useTheme()
  // Radix returns focus to the trigger when the menu closes. Remember whether
  // that interaction came from a pointer, so only keyboard focus keeps a ring.
  const pointerModality = React.useRef(false)
  const [pointerFocus, setPointerFocus] = React.useState(false)
  // Avoid a server/client icon mismatch; the first client render keeps the sun.
  const [mounted, setMounted] = React.useState(false)
  const isDark = mounted && resolvedTheme === "dark"

  React.useEffect(() => { setMounted(true) }, [])

  React.useEffect(() => {
    const markPointer = () => { pointerModality.current = true }
    const markKeyboard = () => { pointerModality.current = false }
    document.addEventListener("pointerdown", markPointer, true)
    document.addEventListener("keydown", markKeyboard, true)
    return () => {
      document.removeEventListener("pointerdown", markPointer, true)
      document.removeEventListener("keydown", markKeyboard, true)
    }
  }, [])

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          title="切换主题"
          onFocus={() => setPointerFocus(pointerModality.current)}
          onBlur={() => setPointerFocus(false)}
          onKeyDown={() => { pointerModality.current = false; setPointerFocus(false) }}
          className={cn(
            "relative text-muted-foreground hover:text-foreground",
            pointerFocus && "focus-visible:ring-0 focus-visible:ring-offset-0"
          )}
        >
          <span aria-hidden="true" className="relative flex size-4 items-center justify-center">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={isDark ? "moon" : "sun"}
                initial={{ opacity: 0, rotate: -35, scale: 0.8 }}
                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                exit={{ opacity: 0, rotate: 35, scale: 0.8 }}
                transition={{ duration: 0.18, ease: EASE_APPLE }}
                className="absolute inset-0 flex items-center justify-center"
              >
                {isDark
                  ? <Moon strokeWidth={1.65} className="size-4" />
                  : <Sun strokeWidth={1.65} className="size-4" />}
              </motion.span>
            </AnimatePresence>
          </span>
          <span className="sr-only">切换主题</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="theme-menu min-w-40 rounded-xl border-border p-1.5 shadow-lg">
        {[
          { value: "light", label: "浅色", Icon: Sun },
          { value: "dark", label: "深色", Icon: Moon },
          { value: "system", label: "系统", Icon: Monitor },
        ].map(({ value, label, Icon }) => (
          <DropdownMenuItem key={value} onClick={() => setTheme(value)} aria-label={label} aria-current={theme === value ? "true" : undefined} className="min-h-11 gap-2.5 rounded-lg px-3">
            <Icon aria-hidden="true" className="size-4" />
            <span>{label}</span>
            {theme === value && <Check aria-hidden="true" className="ml-auto size-4 text-foreground" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
