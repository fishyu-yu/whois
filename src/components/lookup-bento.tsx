import { useState, type PointerEvent, type ReactNode } from 'react'
import {
  Braces, FileDown, Globe2, Grid2X2, Image as ImageIcon, Network, Tags,
} from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { useMotionReduced } from '@/lib/motion'
import { DomainGlobe, PriceLine, ServerStack } from '@/components/lookup-illustrations'

function NetworkExample() {
  // 仅切换图示，不填入表单或触发查询。
  const [ipv6, setIpv6] = useState(true)
  return <section className="bento-card network-card home-step">
    <h2><Network aria-hidden="true" />IP 与 ASN</h2>
    <p>查看网段和所属组织</p>
    <div className="network-example">
      <code>AS15169</code>
      <ServerStack />
      <code aria-live="polite">{ipv6 ? '2001:4860:4860::8888' : '8.8.8.8'}</code>
    </div>
    <label className="network-toggle">
      IPv6 示例
      <Switch checked={ipv6} onCheckedChange={setIpv6} aria-label="IPv6 示例" />
    </label>
  </section>
}

function ExportFiles() {
  return <div className="export-files">
    <span><ImageIcon aria-hidden="true" />PNG</span>
    <span><Braces aria-hidden="true" />JSON</span>
    <span><Grid2X2 aria-hidden="true" />CSV</span>
  </div>
}

function followPointer(event: PointerEvent<HTMLDivElement>) {
  if (event.pointerType !== 'mouse' || !(event.target instanceof Element)) return
  const card = event.target.closest<HTMLElement>('.bento-card')
  if (!card) return
  const { left, top } = card.getBoundingClientRect()
  card.style.setProperty('--spot-x', `${event.clientX - left}px`)
  card.style.setProperty('--spot-y', `${event.clientY - top}px`)
}

export function LookupBento({ children }: { children: ReactNode }) {
  const reduced = useMotionReduced()
  return <div className="lookup-bento" onPointerMove={reduced ? undefined : followPointer}>
    <section className="bento-card domain-card home-step">
      <DomainGlobe />
      <h2><Globe2 aria-hidden="true" />域名注册信息</h2>
      <p>查看注册商、到期时间<br />和 DNS 服务器</p>
      <div className="protocols"><span>WHOIS</span><span>RDAP</span></div>
    </section>
    <section className="bento-card price-card home-step">
      <h2><Tags aria-hidden="true" />注册商参考价</h2>
      <p>注册、续费与转入</p>
      <span className="price-caption">示意图</span>
      <PriceLine />
    </section>
    <NetworkExample />
    {children}
    <section className="bento-card export-card home-step">
      <h2><FileDown aria-hidden="true" />结果导出</h2>
      <p>支持三种文件格式</p>
      <ExportFiles />
    </section>
  </div>
}

/** 用字标列出支持的区域注册机构，不作为赞助或合作声明。 */
export function RegistryWall() {
  return <ul className="registry-wall" aria-label="网络资源注册机构">
    <li className="arin">ARIN</li>
    <li className="ripe">RIPE <span>NCC</span></li>
    <li className="apnic">APNIC</li>
    <li className="lacnic">lacnic</li>
    <li className="afrinic">AFRINIC</li>
  </ul>
}
