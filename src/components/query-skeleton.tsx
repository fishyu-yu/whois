import { Clock3 } from 'lucide-react'

export function QuerySkeleton({ query }: { query: string }) {
  return <section className="query-skeleton result-banner quiet-surface rounded-2xl px-5 py-5 sm:px-7 sm:py-6">
    <p role="status" className="flex items-start gap-2 text-sm font-medium text-signal">
      <Clock3 aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span className="min-w-0 wrap-anywhere">正在查询 <span className="font-mono">{query}</span></span>
    </p>
    <div aria-hidden="true" className="max-w-2xl">
      <div className="mt-4 h-7 w-3/5 max-w-64 rounded-md bg-muted" />
      <div className="mt-3 h-3 w-2/5 max-w-40 rounded bg-muted" />
      <div className="mt-5 h-3 w-4/5 rounded bg-muted" />
    </div>
  </section>
}
