"use client"

import Link from "next/link"
import Image from "next/image"
import { Github, History } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ThemeToggle } from "@/components/theme-toggle"

export function Header({ onHistoryClick }: { onHistoryClick: () => void }) {
  return (
    <header className="border-b border-border bg-card">
      <div className="page-width flex h-16 items-center justify-between gap-2 sm:h-[72px]">
        <Link href="/" className="flex min-w-0 items-center gap-2.5" aria-label="Whale Whois 首页">
          <Image src="/logo.svg" alt="" width={34} height={34} priority />
          <span className="brand-name">Whale Whois</span>
        </Link>
        <nav aria-label="工具" className="flex items-center gap-0.5 sm:gap-2">
          <Button variant="ghost" onClick={onHistoryClick} aria-label="查询历史" aria-haspopup="dialog" aria-controls="history-panel" className="size-9 text-muted-foreground sm:w-auto">
            <History /><span className="hidden sm:inline">查询历史</span>
          </Button>
          <Button variant="ghost" size="icon" asChild className="size-9 text-muted-foreground">
            <a href="https://github.com/fishyu-yu/whois" target="_blank" rel="noreferrer" aria-label="打开 GitHub 仓库"><Github /></a>
          </Button>
          <span className="mx-1 hidden h-5 w-px bg-border sm:block" aria-hidden="true" />
          <ThemeToggle />
        </nav>
      </div>
    </header>
  )
}
