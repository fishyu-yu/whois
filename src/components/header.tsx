"use client"

import Link from "next/link"
import { Github, History } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ThemeToggle } from "@/components/theme-toggle"

export function Header({ onHistoryClick }: { onHistoryClick: () => void }) {
  return (
    <header className="sticky top-0 z-40 h-[52px] shrink-0 border-b border-hairline bg-background/80 backdrop-blur-xl transition-colors duration-300">
      <div className="page-width flex h-full items-center justify-between gap-2">
        <Link href="/" className="flex min-w-0 items-center gap-1.5 text-sm font-semibold tracking-tight" aria-label="Whale Whois 首页">
          <svg viewBox="0 0 24 24" className="size-5 shrink-0" fill="currentColor" aria-hidden="true">
            <path fillRule="evenodd" d="M2 13.5C2 9.9 4.8 7 8.7 7c3.7 0 6.6 2.7 6.6 5.9v.8c2.3-.2 3.8-1.9 3.8-4.3 2.2.7 3.3 2.5 2.5 4.4C20.5 17 16.9 19 10.6 19 5.2 19 2 16.9 2 13.5Zm6-1.2a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z" />
          </svg>
          <span>Whale Whois</span>
        </Link>
        <nav aria-label="工具" className="flex items-center">
          <Button variant="ghost" onClick={onHistoryClick} aria-label="查询历史" aria-haspopup="dialog" aria-controls="history-panel" className="w-11 text-muted-foreground sm:w-auto">
            <History aria-hidden="true" strokeWidth={1.65} /><span className="hidden sm:inline">历史</span>
          </Button>
          <Button variant="ghost" size="icon" asChild className="text-muted-foreground">
            <a href="https://github.com/fishyu-yu/whois" target="_blank" rel="noreferrer" aria-label="打开 GitHub 仓库"><Github aria-hidden="true" strokeWidth={1.65} /></a>
          </Button>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  )
}
