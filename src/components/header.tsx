"use client"

import type { ComponentProps } from "react"
import Link from "next/link"
import { Github, History } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ThemeToggle } from "@/components/theme-toggle"

interface HeaderProps {
  isHome: boolean
  onHistoryClick: () => void
  onFocusSearch: () => void
}

const goHome: NonNullable<ComponentProps<typeof Link>["onNavigate"]> = event => {
  // 同页导航保留搜索框节点；修改键点击仍走原生链接。
  event.preventDefault()
  if (window.location.pathname !== '/') window.history.pushState(null, '', '/')
  window.scrollTo({ top: 0, behavior: 'instant' })
}

export function Header({ isHome, onHistoryClick, onFocusSearch }: HeaderProps) {
  return (
    <header className="relative z-10">
      <div className="page-width grid min-h-18 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-1.5 sm:min-h-21 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:gap-3">
        <Link href="/" prefetch={false} onNavigate={goHome} className="inline-flex min-h-11 min-w-0 items-center gap-2 rounded-lg font-display text-sm font-semibold tracking-tight justify-self-start sm:gap-2.5 sm:text-base" aria-label="Whale Whois 首页">
          <span className="grid size-8 shrink-0 place-items-center rounded-[0.625rem] bg-primary text-primary-foreground sm:size-10">
            <svg viewBox="0 0 24 24" className="size-5 sm:size-6" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M2 13.5C2 9.9 4.8 7 8.7 7c3.7 0 6.6 2.7 6.6 5.9v.8c2.3-.2 3.8-1.9 3.8-4.3 2.2.7 3.3 2.5 2.5 4.4C20.5 17 16.9 19 10.6 19 5.2 19 2 16.9 2 13.5Zm6-1.2a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z" />
            </svg>
          </span>
          <span>Whale Whois</span>
        </Link>
        <nav aria-label="主导航" className="flex items-center sm:gap-1.5">
          <Button asChild variant="ghost" className="hidden rounded-full border border-transparent px-4 text-muted-foreground aria-[current=page]:border-border aria-[current=page]:bg-muted aria-[current=page]:text-foreground sm:inline-flex">
            <Link href="/" prefetch={false} onNavigate={goHome} aria-current={isHome ? 'page' : undefined}>首页</Link>
          </Button>
          <Button type="button" variant="ghost" onClick={onHistoryClick} aria-label="查询历史" aria-haspopup="dialog" aria-controls="history-panel" className="w-11 rounded-full text-muted-foreground sm:w-auto sm:px-4">
            <History aria-hidden="true" strokeWidth={1.65} className="sm:hidden" /><span className="hidden sm:inline">查询历史</span>
          </Button>
          <Button asChild variant="ghost" className="w-11 rounded-full text-muted-foreground sm:w-auto sm:px-4">
            <a href="https://github.com/fishyu-yu/whois" target="_blank" rel="noreferrer" aria-label="打开 GitHub 仓库">
              <Github aria-hidden="true" strokeWidth={1.65} className="sm:hidden" /><span className="hidden sm:inline">GitHub</span>
            </a>
          </Button>
        </nav>
        <div className="flex items-center justify-end gap-2.5">
          <Button type="button" className="hidden rounded-full px-5 font-semibold sm:inline-flex" onClick={onFocusSearch}>快速查询</Button>
          <ThemeToggle />
        </div>
      </div>
    </header>
  )
}
