import type { ReactNode } from "react"
import { Waves, ArrowUpRight } from "lucide-react"

export function LayoutWrapper({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col selection:bg-primary/20">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-card focus:p-3">跳到查询内容</a>
      {children}
      <footer className="mt-auto border-t border-border">
        <div className="page-width flex flex-wrap items-center justify-between gap-x-5 gap-y-3 py-5 text-xs text-muted-foreground">
          <p className="flex items-center gap-2"><Waves size={17} aria-hidden="true" /> © {new Date().getFullYear()} Whale Education Co., Ltd.</p>
          <a href="https://www.nazhumi.com/" target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:text-primary">域名报价来源：Nazhumi <ArrowUpRight size={14} /></a>
        </div>
      </footer>
    </div>
  )
}
