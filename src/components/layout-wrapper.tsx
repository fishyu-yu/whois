import type { ReactNode } from "react"

export function LayoutWrapper({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col selection:bg-primary/20">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-card focus:p-3">跳到查询内容</a>
      {children}
      <footer className="mt-auto">
        <div className="page-width flex flex-wrap justify-center gap-x-5 gap-y-1 py-5 text-center text-xs text-quiet">
          <p>© {new Date().getFullYear()} Whale Education Co., Ltd.</p>
          <a href="https://www.nazhumi.com/" target="_blank" rel="noreferrer" className="hover:text-foreground hover:underline">域名报价来源：Nazhumi</a>
        </div>
      </footer>
    </div>
  )
}
