import { ChevronRight, History } from 'lucide-react'
import { HistoryList, type HistoryItem } from '@/components/history-list'
import { queryKind } from '@/components/query-kind'
import { Button } from '@/components/ui/button'

interface RecentLookupsProps {
  history: HistoryItem[]
  onSelect: (item: HistoryItem) => void
  onShowHistory: () => void
}

export function RecentLookups({ history, onSelect, onShowHistory }: RecentLookupsProps) {
  return (
    <section aria-labelledby="recent-title" className="home-step step-recent mt-7 min-w-0 sm:mt-9">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 id="recent-title" className="flex items-center gap-2 text-base font-semibold">
          <History aria-hidden="true" className="size-4 text-signal" />最近查询
        </h2>
        {history.length > 0 && <Button type="button" variant="ghost" aria-haspopup="dialog" aria-controls="history-panel" className="text-sm text-signal" onClick={onShowHistory}>查看全部</Button>}
      </div>
      <HistoryList history={history} limit={3} className="quiet-surface divide-y divide-hairline rounded-2xl p-1.5" empty={
        <div className="px-4 py-4 sm:px-5">
          <p className="text-sm font-medium">暂无查询记录</p>
          <p className="mt-1 text-sm text-muted-foreground">查询后，最近 3 条记录会显示在这里。</p>
        </div>
      }>
        {item => {
          const { label, Icon } = queryKind(item.type, item.query)
          const date = new Date(item.timestamp)
          return (
            <button type="button" onClick={() => onSelect(item)} className="recent-link flex min-h-13 w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left focus-visible:outline-offset-[-2px] sm:px-3.5">
              <span className="lookup-glyph"><Icon aria-hidden="true" strokeWidth={1.6} className="size-4" /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-mono text-sm wrap-anywhere">{item.query}</span>
                <span className="block text-xs text-quiet">{label}</span>
              </span>
              {!Number.isNaN(date.valueOf()) && <time dateTime={item.timestamp} className="shrink-0 text-xs text-quiet tabular-nums">{date.toLocaleDateString('zh-CN')}</time>}
              <ChevronRight aria-hidden="true" className="recent-arrow size-4 shrink-0 text-signal" />
            </button>
          )
        }}
      </HistoryList>
    </section>
  )
}
