"use client"

import type { ComponentProps } from "react"
import Link from "next/link"
import { Github, History, Search } from "lucide-react"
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
      <div className="page-width flex min-h-16 items-center justify-between gap-1 sm:min-h-19">
        <Link href="/" prefetch={false} onNavigate={goHome} className="inline-flex min-h-11 min-w-0 items-center gap-2 rounded-lg font-display text-sm font-bold tracking-tight sm:text-lg" aria-label="Whale Whois 首页">
          <svg viewBox="0 0 40 32" className="w-8 shrink-0 sm:w-10" fill="currentColor" aria-hidden="true">
            <path fillRule="evenodd" d="M1 17C1 10 6 6 14 6C22 6 27 11 28 18C31 18 33 16 33 13C29 12 27 9 27 6C30 6 33 7 34 10C35 7 37 5 40 5C40 9 39 12 36 13C36 23 30 29 17 29C7 29 1 24 1 17ZM9 16a1.8 1.8 0 1 0 3.6 0A1.8 1.8 0 1 0 9 16Z" />
          </svg>
          <span>Whale Whois</span>
        </Link>
        <nav aria-label="主导航" className="flex items-center text-muted-foreground sm:gap-1">
          <Button asChild variant="ghost" className="hidden rounded-full aria-[current=page]:text-foreground sm:inline-flex">
            <Link href="/" prefetch={false} onNavigate={goHome} aria-current={isHome ? 'page' : undefined}>首页</Link>
          </Button>
          <Button type="button" variant="ghost" onClick={onHistoryClick} aria-label="查询历史" aria-haspopup="dialog" aria-controls="history-panel" className="w-11 rounded-full sm:w-auto">
            <History aria-hidden="true" strokeWidth={1.65} className="size-[18px]" /><span className="hidden sm:inline">查询历史</span>
          </Button>
          <Button type="button" variant="ghost" aria-label="快速查询" title="快速查询 (/)" className="hidden rounded-full sm:inline-flex" onClick={onFocusSearch}>
            <Search aria-hidden="true" strokeWidth={1.65} />快速查询
          </Button>
          <span aria-hidden="true" className="mx-2 hidden h-4 w-px bg-border sm:block" />
          <Button asChild variant="ghost" size="icon" className="rounded-full">
            <a href="https://github.com/fishyu-yu/whois" target="_blank" rel="noreferrer" aria-label="打开 GitHub 仓库" title="GitHub">
              <Github aria-hidden="true" strokeWidth={1.65} className="size-[19px]" />
            </a>
          </Button>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  )
}
