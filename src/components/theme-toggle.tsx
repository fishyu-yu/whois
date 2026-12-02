/**
 * 文件：src/components/theme-toggle.tsx
 * 用途：提供主题切换的下拉按钮，支持浅色/深色/系统
 * 作者：Ryan
 * 创建日期：2025-09-25
 * 修改记录：
 * - 2025-09-25：添加中文文件头与 JSDoc 注释
 */
"use client"

import * as React from "react"
import { Check, Monitor, Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"

import { Button } from "@/components/ui/button"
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
  const { setTheme, theme } = useTheme()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" title="切换主题" className="relative rounded-full border border-border bg-card/40 text-muted-foreground hover:text-foreground">
          <span aria-hidden="true" className="theme-glyph grid size-4">
            <Sun strokeWidth={1.65} className="theme-sun size-4" />
            <Moon strokeWidth={1.65} className="theme-moon size-4" />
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
