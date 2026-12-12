import { ChevronRight, History } from 'lucide-react'
import { HistoryList, type HistoryItem } from '@/components/history-list'
import { queryKind } from '@/components/query-kind'
import { Button } from '@/components/ui/button'

interface RecentLookupsProps {
  history: HistoryItem[]
  onSelect: (item: HistoryItem) => void
  onShowHistory: () => void
}

function EmptyHistory() {
  return <div className="empty-history">
    <p>暂无查询记录</p>
    <p>最近 3 条记录会显示在这里。</p>
    <svg viewBox="0 0 128 128" fill="none" aria-hidden="true" className="history-dial">
      <circle cx="64" cy="64" r="58" stroke="currentColor" strokeWidth="6" strokeDasharray="1 4" pathLength="300" opacity=".32" />
      <circle cx="64" cy="64" r="47" stroke="var(--hairline)" strokeWidth="4" />
      <circle className="dial-arc" cx="64" cy="64" r="47" stroke="var(--focus)" strokeWidth="4" strokeLinecap="round" pathLength="100" strokeDasharray="72 100" transform="rotate(-90 64 64)" />
      <path d="M64 36v28l18 11" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <circle cx="64" cy="64" r="4" fill="var(--foreground)" />
    </svg>
  </div>
}

export function RecentLookups({ history, onSelect, onShowHistory }: RecentLookupsProps) {
  return (
    <section aria-labelledby="recent-title" className="bento-card recent-card home-step">
      <div className="flex items-center justify-between gap-3">
        <h2 id="recent-title"><History aria-hidden="true" />最近查询</h2>
        {history.length > 0 && <Button type="button" variant="ghost" aria-haspopup="dialog" aria-controls="history-panel" className="-my-2 -mr-2 px-2 text-xs text-muted-foreground" onClick={onShowHistory}>查看全部<ChevronRight aria-hidden="true" /></Button>}
      </div>
      <HistoryList history={history} limit={3} className="recent-list divide-y divide-hairline" empty={<EmptyHistory />}>
        {item => {
          const { label, Icon } = queryKind(item.type, item.query)
          const date = new Date(item.timestamp)
          return (
            <button type="button" onClick={() => onSelect(item)} className="recent-link flex min-h-11 w-full items-center gap-2 rounded-lg px-1.5 py-1 text-left focus-visible:outline-offset-[-2px]">
              <Icon aria-hidden="true" strokeWidth={1.6} className="size-4 shrink-0 text-muted-foreground" />
              <span className="sr-only">{label}</span>
              <span className="min-w-0 flex-1 truncate font-mono text-sm" title={item.query}>{item.query}</span>
              {!Number.isNaN(date.valueOf()) && <time dateTime={item.timestamp} className="shrink-0 text-xs text-quiet tabular-nums">{date.toLocaleDateString('zh-CN')}</time>}
              <ChevronRight aria-hidden="true" className="recent-arrow size-4 shrink-0 text-muted-foreground" />
            </button>
          )
        }}
      </HistoryList>
    </section>
  )
}
