import type { ReactNode } from "react"

export function LayoutWrapper({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col selection:bg-primary/20">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-card focus:p-3">跳到查询内容</a>
      {children}
      <footer className="mt-auto">
        <div className="page-width flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-t border-border py-5 text-xs text-quiet">
          <p>© 2008-2026 Whale Network Inc.</p>
          <a href="https://www.nazhumi.com/" target="_blank" rel="noreferrer" className="rounded-sm underline-offset-4 hover:text-signal hover:underline">域名报价来源：Nazhumi</a>
        </div>
      </footer>
    </div>
  )
}
