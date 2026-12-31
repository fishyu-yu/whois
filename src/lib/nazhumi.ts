import { domainToASCII, domainToUnicode } from 'node:url'
import { validateDomain } from './domain-utils'

/** 原币种标准价；上游没有提供统一的计费年限。 */
export interface RegistrarQuote {
  suffix: string
  registrarCode: string
  registrarName: string
  currency: string
  register: number | null
  renew: number | null
  transfer: number | null
  updatedAt: string | null
  sourceUrl: string
}

interface IdentityHints { registrar: string; registrarIanaId: string; registrarUrl: string }
export interface PricingInput extends IdentityHints { suffix: string | null }
interface DirectoryEntry { key: string; name: string; url: string; active: boolean }

export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

export function parsePricingInput(body: unknown): PricingInput {
  if (!isRecord(body) || typeof body.domain !== 'string' || body.domain.length > 253) throw new Error('无效域名')
  const domain = body.domain.trim()
  if (!validateDomain(domain).isValid) throw new Error('无效域名')
  const validation = validateDomain(domainToASCII(domain))
  if (!validation.isValid) throw new Error('无效域名')
  const text = (v: unknown, max: number) => {
    if (v == null) return ''
    if (typeof v !== 'string' || v.length > max || /[\x00-\x1f\x7f]/.test(v)) throw new Error('无效注册商信息')
    return v.trim()
  }
  const id = body.registrarIanaId
  return {
    // Unknown PSL boundaries are intentionally NOT guessed from the last label.
    suffix: validation.registrableDomain ? validation.publicSuffix || null : null,
    registrar: text(body.registrar, 256), registrarUrl: text(body.registrarUrl, 1024),
    registrarIanaId: text(typeof id === 'number' && Number.isSafeInteger(id) ? String(id) : id, 16),
  }
}

// IANA registrar-ids-1.csv legal names/IDs, cross-checked with the Nazhumi
// directory (2026-12-01). These are exact identities, not brand-family rules.
// In particular, do not map other registrars using the same RDAP host, resellers,
// numbered subsidiaries or Alibaba Cloud's international storefront to aliyun.
interface Identity { ids: string[]; names: string[]; hosts?: string[] }
const identities = new Map<string, Identity>(Object.entries({
  aliyun: { ids: ['420', '1599'], names: ['Alibaba Cloud Computing (Beijing) Co., Ltd.', 'Alibaba Cloud Computing Ltd. d/b/a HiChina (www.net.cn)', '阿里云计算有限公司（万网）', '阿里云计算有限公司'], hosts: ['net.cn', 'aliyun.com'] },
  // Tencent lists DNSPod as a registrar (https://cloud.tencent.com/document/faq/242/18622).
  // The RDAP hosts are shared and only corroborate an independently matched name or ID.
  tencent: { ids: ['1697'], names: ['DNSPod, Inc.', '烟台帝思普网络科技有限公司'], hosts: ['dnspod.cn', 'dnspod.com', 'rdap.dnspod.cn', 'rdap.dnspod.com'] },
  west: { ids: ['1556'], names: ['Chengdu West Dimension Digital Technology Co., Ltd.', '成都西维数码科技有限公司'] },
  xinnet: { ids: ['120'], names: ['Xin Net Technology Corporation'] },
  ename: { ids: ['1331'], names: ['eName Technology Co., Ltd.'] },
  '22cn': { ids: ['1555'], names: ['22net, Inc.'] },
  cloudflare: { ids: ['1910'], names: ['Cloudflare, Inc.'] },
  dynadot: { ids: ['472'], names: ['Dynadot Inc'] },
  godaddy: { ids: ['146'], names: ['GoDaddy.com, LLC'] },
  // Registry RDAP uses the punctuated name; the registrar's own RDAP returns NAMECHEAP INC.
  namecheap: { ids: ['1068'], names: ['NameCheap, Inc.', 'NAMECHEAP INC'], hosts: ['namecheap.com'] },
  namecom: { ids: ['625'], names: ['Name.com, Inc.'] },
  namesilo: { ids: ['1479'], names: ['NameSilo, LLC'] },
  porkbun: { ids: ['1861'], names: ['Porkbun LLC'] },
  spaceship: { ids: ['3862'], names: ['Spaceship, Inc.'] },
  networksolutions: { ids: ['2'], names: ['Network Solutions, LLC'] },
  gandi: { ids: ['81'], names: ['Gandi SAS'] },
  gname: { ids: ['1923'], names: ['Gname.com Pte. Ltd.'] },
  ionos: { ids: ['83'], names: ['IONOS SE'] },
  netim: { ids: ['1519'], names: ['NETIM SAS'] },
}))

export function readDirectory(data: Record<string, unknown>): DirectoryEntry[] {
  if (!Array.isArray(data.registrars) || !data.registrars.length) throw new Error('无效注册商目录')
  return data.registrars.map((row: unknown) => {
    if (!isRecord(row) || typeof row.key !== 'string' || row.key === 'all' || !/^[a-z0-9-]{1,64}$/.test(row.key) ||
        typeof row.name !== 'string' || !row.name.trim() || row.name.length > 256 || typeof row.url !== 'string' ||
        typeof row.active !== 'boolean') throw new Error('无效注册商目录条目')
    return { key: row.key, name: row.name, url: row.url, active: row.active }
  })
}

function officialHost(raw: string) {
  try {
    const url = new URL(raw)
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port) return null
    return url.hostname.toLowerCase().replace(/^www\./, '')
  } catch { return null }
}

const nameKey = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')

export function matchRegistrar(rows: DirectoryEntry[], hints: IdentityHints): DirectoryEntry | null {
  const { registrar, registrarIanaId, registrarUrl } = hints
  if (!registrar && !registrarIanaId) return null // URLs may be affiliate or shared service links, not identities.
  // Each supplied identifier must independently identify the same unique row.
  const name = nameKey(registrar)
  const byName = name ? rows.filter(row => [row.name, ...(identities.get(row.key)?.names || [])]
    .some(alias => nameKey(alias) === name)) : []
  const byId = registrarIanaId ? rows.filter(row => identities.get(row.key)?.ids.includes(registrarIanaId)) : []
  if ((name && byName.length !== 1) || (registrarIanaId && byId.length !== 1)) return null
  if (name && registrarIanaId && byName[0] !== byId[0]) return null
  const row = byName[0] || byId[0]
  if (!row.active || rows.some(other => other !== row && (other.key === row.key || nameKey(other.name) === nameKey(row.name)))) return null
  if (registrarUrl) {
    const host = officialHost(registrarUrl)
    if (!host || (host !== officialHost(row.url) && !identities.get(row.key)?.hosts?.includes(host))) return null
  }
  return row
}

const currencies = new Set<string>(Intl.supportedValuesOf('currency'))
const priceValue = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null

export function quoteUrl(code: string, suffix: string) {
  return 'https://www.nazhumi.com/api/v1?' + new URLSearchParams({ registrar: code, domain: suffix })
}

export function readQuote(data: Record<string, unknown>, row: DirectoryEntry, suffix: string): RegistrarQuote | null {
  // IDN requests use ASCII; the upstream response can echo the Unicode spelling.
  if (data.registrar !== row.key || data.registrarname !== row.name ||
      (data.domain !== suffix && data.domain !== domainToUnicode(suffix)) || !isRecord(data.price)) {
    throw new Error('报价与请求不匹配')
  }
  const p = data.price
  const currency = typeof p.currency === 'string' ? p.currency.toUpperCase() : ''
  if (!currencies.has(currency)) return null
  const register = priceValue(p.register), renew = priceValue(p.renew), transfer = priceValue(p.transfer)
  if (register === null && renew === null && transfer === null) return null
  const updatedAt = typeof p.updatedtime === 'string' && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(p.updatedtime)
    ? p.updatedtime.replace(' ', 'T') + '+08:00' : null
  return { registrarCode: row.key, registrarName: row.name, suffix, currency, register, renew, transfer,
    updatedAt, sourceUrl: quoteUrl(row.key, suffix) }
}
