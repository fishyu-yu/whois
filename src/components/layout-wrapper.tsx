import type { ReactNode } from "react"

export function LayoutWrapper({ children }: { children: ReactNode }) {
  const year = new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Asia/Shanghai' }).format(new Date())
  return (
    <div className="flex min-h-svh flex-col selection:bg-signal/25">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-card focus:p-3">跳到查询内容</a>
      {children}
      <footer className="mt-auto">
        <div className="page-width grid justify-items-center gap-2 border-t border-border py-5 text-xs text-quiet sm:grid-cols-[1fr_auto_1fr] sm:items-center">
          <p className="sm:justify-self-start">© 2008-{year} Whale Network Inc.</p>
          <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer" className="whitespace-nowrap rounded-sm underline-offset-4 hover:text-signal hover:underline">粤ICP备2026217157号-1</a>
          <a href="https://www.nazhumi.com/" target="_blank" rel="noreferrer" className="rounded-sm underline-offset-4 hover:text-signal hover:underline sm:justify-self-end">域名报价来源：Nazhumi</a>
        </div>
      </footer>
    </div>
  )
}
