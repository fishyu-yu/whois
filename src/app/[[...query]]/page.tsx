import { LayoutWrapper } from '@/components/layout-wrapper'
import { QueryPage } from '@/components/query-page'

// One route keeps the same query UI for home, domains, IP/CIDR and ASN.
export default function Page() {
  return <LayoutWrapper><QueryPage /></LayoutWrapper>
}
