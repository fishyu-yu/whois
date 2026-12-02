import { Globe2, Network, Router, Search } from 'lucide-react'

/** 同一种查询对象在示例、历史与结果中使用同一名称和图标。 */
export function queryKind(type: string, query: string) {
  switch (type) {
    case 'domain': return { label: '域名', Icon: Globe2 }
    case 'ip': return { label: query.includes('/') ? 'CIDR 网段' : 'IP 地址', Icon: Network }
    case 'asn': return { label: 'ASN', Icon: Router }
    default: return { label: '查询对象', Icon: Search }
  }
}
