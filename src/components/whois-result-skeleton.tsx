/**
 * 文件：src/components/whois-result-skeleton.tsx
 * 用途：查询进行中时展示与结果页结构一致的极简骨架屏
 * 说明：仅提供结构占位，动画与低对比度扫光由 globals.css 的 .skeleton 承载。
 */

export function WhoisResultSkeleton({ type }: { type?: string }) {
  const showPricing = type !== "ip" && type !== "asn"

  return (
    <div aria-hidden="true" className="mx-auto w-full min-w-0 space-y-4 pb-10">
      {/* 顶部概览 */}
      <div className="result-banner quiet-surface min-w-0 overflow-hidden rounded-xl">
        <div className="space-y-4 px-5 py-6 sm:px-6 sm:py-7">
          <div className="flex items-center gap-3">
            <span className="skeleton h-3 w-20" />
            <span className="h-3 w-px bg-border" />
            <span className="skeleton h-3 w-9" />
          </div>
          <span className="skeleton block h-9 w-[min(100%,20rem)]" />
          <span className="skeleton block h-3.5 w-[min(100%,13rem)]" />
          <div className="flex flex-wrap gap-x-4 gap-y-2 pt-1">
            <span className="skeleton h-3 w-24" />
            <span className="skeleton h-3 w-32" />
            <span className="skeleton h-3 w-20" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 border-t border-border/60 bg-muted/20 p-3 sm:flex sm:px-5 sm:py-3">
          {[0, 1, 2, 3].map(item => <span key={item} className="skeleton h-9 flex-1 rounded-lg" />)}
        </div>
      </div>

      {/* 注册商参考价：与紧凑提示条同高 */}
      {showPricing && (
        <div className="quiet-surface flex h-12 items-center justify-between gap-3 rounded-xl px-4 sm:px-5">
          <span className="skeleton h-3 w-44" />
          <span className="skeleton h-3 w-24" />
        </div>
      )}

      {/* 信息区：左主卡 + 右侧堆叠 */}
      <div className="grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-12">
        <div className="quiet-surface min-w-0 rounded-2xl lg:col-span-7">
          <div className="flex items-center gap-2 border-b border-border/60 px-5 py-4">
            <span className="skeleton size-4 rounded" />
            <span className="skeleton h-3.5 w-16" />
          </div>
          <div className="grid gap-6 px-5 py-5 md:grid-cols-2">
            {[0, 1].map(column => (
              <div key={column} className="space-y-3">
                <span className="skeleton block h-3 w-12" />
                <span className="skeleton block h-4 w-3/4" />
                <span className="skeleton block h-4 w-1/2" />
                <span className="skeleton block h-4 w-2/3" />
              </div>
            ))}
            <div className="space-y-3 md:col-span-2">
              <span className="skeleton block h-3 w-16" />
              <div className="grid gap-2 sm:grid-cols-2">
                {[0, 1, 2, 3].map(item => <span key={item} className="skeleton h-9 rounded-lg" />)}
              </div>
            </div>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-5">
          {[0, 1].map(card => (
            <div key={card} className="quiet-surface min-w-0 rounded-2xl">
              <div className="flex items-center gap-2 border-b border-border/60 px-5 py-4">
                <span className="skeleton size-4 rounded" />
                <span className="skeleton h-3.5 w-16" />
              </div>
              <div className="space-y-4 px-5 py-5">
                <div className="space-y-2"><span className="skeleton block h-3 w-12" /><span className="skeleton block h-4 w-28" /></div>
                <div className="space-y-2"><span className="skeleton block h-3 w-12" /><span className="skeleton block h-4 w-24" /></div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 折叠面板 */}
      <div className="quiet-surface h-14 rounded-xl" />
      <div className="quiet-surface h-14 rounded-xl" />
      <span className="skeleton block h-2.5 w-2/3 max-w-md" />
    </div>
  )
}
