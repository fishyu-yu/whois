/**
 * 文件：src/components/whois-result.tsx
 * 用途：Whois 查询结果展示组件
 * 修改记录：
 * - 2025-12-15: 重构为现代 UI 风格
 * - 2025-12-15: 完善详细信息展示，包括联系人、注册商等，并增加导出功能
 * - 2025-12-16: 极简主义设计重构 (Apple Style)
 * - 2026-12-01: 分块入场、语义状态点、DNS 一键复制与 12 列信息区
 */
"use client"

import { useEffect, useRef, useState, type CSSProperties } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { Globe, Server, Calendar, User, Mail, Phone, MapPin, Download, AlertTriangle, ExternalLink, ImageDown, Loader2, Clock3 } from "lucide-react"
import { cn } from "@/lib/utils"
import { csvContent, downloadBlob, exportBasename, exportResultImage } from "@/lib/export-utils"
import { CopyFeedbackIcon } from "@/components/copy-feedback"
import { ResultDisclosure } from "@/components/result-disclosure"
import { RegistrarPricing } from "@/components/registrar-pricing"

// RDAP/EPP 域名状态字典
const STATUS_INFO: Record<string, { label: string; severity: number; description?: string }> = {
  ok: { label: "正常", severity: 0, description: "域名状态正常，可以解析和续费" },
  active: { label: "活跃", severity: 0 },
  clienthold: { label: "暂停解析 (Client)", severity: 3, description: "注册商暂停了解析，通常是因为未验证邮箱或欠费" },
  serverhold: { label: "暂停解析 (Server)", severity: 3, description: "注册局暂停了解析，通常涉及法律或滥用问题" },
  redemptionperiod: { label: "赎回期", severity: 3, description: "域名已过期并进入赎回期，恢复费用较高" },
  pendingdelete: { label: "等待删除", severity: 3, description: "域名即将被删除并释放" },
  inactive: { label: "未激活", severity: 2 },
  clientDeleteProhibited: { label: "禁止删除 (Client)", severity: 1 },
  serverDeleteProhibited: { label: "禁止删除 (Server)", severity: 1 },
  clientUpdateProhibited: { label: "禁止更新 (Client)", severity: 1 },
  serverUpdateProhibited: { label: "禁止更新 (Server)", severity: 1 },
  clientRenewProhibited: { label: "禁止续费 (Client)", severity: 1 },
  serverRenewProhibited: { label: "禁止续费 (Server)", severity: 1 },
  clientTransferProhibited: { label: "禁止转移 (Client)", severity: 1, description: "域名锁定，防止被恶意转移" },
  serverTransferProhibited: { label: "禁止转移 (Server)", severity: 1 },
  pendingCreate: { label: "等待创建", severity: 1 },
  pendingRenew: { label: "等待续费", severity: 1 },
  pendingTransfer: { label: "等待转移", severity: 1 },
  pendingUpdate: { label: "等待更新", severity: 1 },
  pendingRestore: { label: "等待恢复", severity: 2 },
  autoRenewPeriod: { label: "自动续费宽限期", severity: 0 },
  renewPeriod: { label: "续费宽限期", severity: 0 },
  addPeriod: { label: "新增宽限期", severity: 0 },
  transferPeriod: { label: "转移宽限期", severity: 0 },
  locked: { label: "锁定", severity: 2 },
}

const canonicalizeStatus = (code: string) => (code || "")
  .trim()
  .replace(/[\s\-_]+/g, "")
  .toLowerCase()

const STATUS_INFO_CANONICAL: Record<string, { label: string; severity: number; description?: string }> = Object.fromEntries(
  Object.entries(STATUS_INFO).map(([key, info]) => [canonicalizeStatus(key), info])
)

interface WhoisResultProps {
  data: any
}

const getStatusInfo = (code: string) => {
  const codeNoSpaces = (code || "").trim().replace(/[\s\-_]+/g, "")
  const canonical = canonicalizeStatus(code)
  const info = STATUS_INFO_CANONICAL[canonical]
  if (info) return { code: codeNoSpaces, ...info }
  return { code: codeNoSpaces, label: codeNoSpaces || "未知状态", severity: 1 }
}

const formatDate = (dateStr?: string) => {
  if (!dateStr) return "未知"
  try {
    const date = new Date(dateStr)
    if (Number.isNaN(date.getTime())) return dateStr
    return date.toLocaleDateString("zh-CN", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    })
  } catch {
    return dateStr
  }
}

const calculateDaysRemaining = (dateStr?: string) => {
  if (!dateStr) return null
  try {
    const target = new Date(dateStr).getTime()
    if (Number.isNaN(target)) return null
    const now = new Date().getTime()
    const diff = target - now
    return Math.ceil(diff / (1000 * 60 * 60 * 24))
  } catch {
    return null
  }
}

const formatDisplayValue = (value: any): string => {
  if (Array.isArray(value)) return value.map(formatDisplayValue).filter(Boolean).join("\n")
  if (value && typeof value === "object") return JSON.stringify(value, null, 2)
  return value === undefined || value === null ? "" : String(value)
}

type StatusTone = "ok" | "warn" | "danger" | "neutral"

const STATUS_DOT_CLASS: Record<StatusTone, string> = {
  ok: "bg-status-ok",
  warn: "bg-status-warn",
  danger: "bg-status-danger",
  neutral: "bg-foreground/25",
}

/** The only chromatic accent in the result view: a 6px semantic dot. */
function StatusDot({ tone = "neutral", className }: { tone?: StatusTone; className?: string }) {
  return <span aria-hidden="true" className={cn("inline-block size-1.5 shrink-0 rounded-full", STATUS_DOT_CLASS[tone], className)} />
}

const statusTone = (severity: number): StatusTone => severity === 0 ? "ok" : severity === 2 ? "warn" : severity >= 3 ? "danger" : "neutral"

/** Blocks rise in at 50ms intervals; only the delay is inline. */
const enterStyle = (index: number): CSSProperties => ({ animationDelay: `${index * 50}ms` })

const CONTACT_KEYS = [
  "name", "Name", "organization", "org", "Organization", "email", "Email", "e-mail",
  "phone", "Phone", "phone-number", "fax", "Fax", "title", "Title", "role", "Role",
  "street", "address", "Street", "city", "City", "state", "State", "province",
  "postalCode", "postal_code", "zip", "country", "Country", "country-code",
]

const hasContactData = (contact: Record<string, any> | null | undefined) =>
  Boolean(contact) && CONTACT_KEYS.some(key => formatDisplayValue(contact![key]).trim().length > 0)

/** One DNS record with a hover-revealed copy action; the icon confirms for 1.5s. */
function NameServerRow({ value }: { value: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle")
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (resetTimer.current) clearTimeout(resetTimer.current)
  }, [])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setState("copied")
    } catch {
      setState("failed")
    }
    if (resetTimer.current) clearTimeout(resetTimer.current)
    resetTimer.current = setTimeout(() => setState("idle"), 1500)
  }

  return (
    <div className="group/ns flex min-w-0 items-center gap-2 rounded-lg bg-muted/60 px-3 py-2 transition-colors duration-150 hover:bg-muted motion-reduce:transition-none">
      <Server aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="min-w-0 flex-1 whitespace-pre-wrap break-all font-mono text-xs leading-5">{value}</span>
      <button type="button" data-export-ignore onClick={handleCopy}
        aria-label={state === "copied" ? `${value} 已复制` : `复制 ${value}`}
        title={state === "failed" ? "复制失败，请重试" : "复制"}
        className={cn(
          "inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-[opacity,color,background-color,transform] duration-150 hover:bg-background hover:text-foreground focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 group-hover/ns:opacity-100 [@media(hover:none)]:opacity-100",
          state === "copied" && "text-status-ok opacity-100",
          state === "failed" && "text-status-danger opacity-100"
        )}>
        {state === "copied"
          ? <CopyFeedbackIcon state="copied" className="size-3.5 [&_svg]:size-3.5" />
          : state === "failed"
            ? <CopyFeedbackIcon state="failed" className="size-3.5 [&_svg]:size-3.5" />
            : <CopyFeedbackIcon state="idle" className="size-3.5 [&_svg]:size-3.5" />}
      </button>
    </div>
  )
}

interface ContactCardProps {
  title: string
  contact: Record<string, any> | null
  alwaysShow?: boolean
}

// Keep the component identity stable when export or clipboard feedback changes.
function ContactCard({ title, contact, alwaysShow = false }: ContactCardProps) {
  const name = contact?.name || contact?.Name
  const org = contact?.organization || contact?.org || contact?.Organization
  const email = contact?.email || contact?.Email || contact?.["e-mail"]
  const phone = contact?.phone || contact?.Phone || contact?.["phone-number"]
  const fax = contact?.fax || contact?.Fax
  const titleText = contact?.title || contact?.Title
  const role = contact?.role || contact?.Role
  const street = contact?.street || contact?.address || contact?.Street
  const city = contact?.city || contact?.City
  const state = contact?.state || contact?.State || contact?.province
  const postalCode = contact?.postalCode || contact?.postal_code || contact?.zip
  const country = contact?.country || contact?.Country || contact?.["country-code"]
  const hasData = hasContactData(contact)

  if (!hasData && !alwaysShow) return null

  return (
    <Card className="min-w-0 gap-0 py-0">
      <CardHeader className="border-b border-border/60 px-5 py-4 sm:px-5">
        <CardTitle className="flex items-center gap-2 text-sm font-medium">
          <User aria-hidden="true" className="size-4 text-muted-foreground" />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="min-w-0 space-y-4 px-5 py-5 text-sm sm:px-5">
        {hasData ? (
          <>
            {(name || org || titleText || role) && (
              <div className="space-y-1 [overflow-wrap:anywhere]">
                {name && <p className="whitespace-pre-wrap font-medium leading-6">{formatDisplayValue(name)}</p>}
                {org && <p className="whitespace-pre-wrap leading-6 text-muted-foreground">{formatDisplayValue(org)}</p>}
                {(titleText || role) && <p className="text-xs leading-5 text-muted-foreground">{[titleText, role].map(formatDisplayValue).filter(Boolean).join(" · ")}</p>}
              </div>
            )}
            {(email || phone || fax) && (
              <div className="space-y-2">
                {email && (
                  <p className="flex min-w-0 items-start gap-2">
                    <Mail aria-hidden="true" className="mt-1 size-3.5 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 whitespace-pre-wrap break-all font-mono text-xs leading-6">{formatDisplayValue(email)}</span>
                  </p>
                )}
                {phone && (
                  <p className="flex min-w-0 items-start gap-2">
                    <Phone aria-hidden="true" className="mt-1 size-3.5 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 whitespace-pre-wrap break-all font-mono text-xs leading-6">{formatDisplayValue(phone)}</span>
                  </p>
                )}
                {fax && <p className="whitespace-pre-wrap break-all font-mono text-xs leading-6 text-muted-foreground">传真：{formatDisplayValue(fax)}</p>}
              </div>
            )}
            {(street || city || state || postalCode || country) && (
              <div className="flex min-w-0 items-start gap-2 text-muted-foreground">
                <MapPin aria-hidden="true" className="mt-1 size-3.5 shrink-0" />
                <div className="min-w-0 whitespace-pre-wrap text-xs leading-6 [overflow-wrap:anywhere]">
                  {street && <p>{formatDisplayValue(street)}</p>}
                  <p>{[city, state, postalCode, country].map(formatDisplayValue).filter(Boolean).join(", ")}</p>
                </div>
              </div>
            )}
          </>
        ) : <p className="py-2 text-xs leading-6 text-muted-foreground">未返回联系信息</p>}
      </CardContent>
    </Card>
  )
}

export function WhoisResult({ data }: WhoisResultProps) {
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState(false)
  const [exportingImage, setExportingImage] = useState(false)
  const [exportError, setExportError] = useState('')
  const resultRef = useRef<HTMLDivElement>(null)
  const exportInProgress = useRef(false)
  const copyResetTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (copyResetTimer.current) clearTimeout(copyResetTimer.current)
  }, [])

  if (!data || !data.result) return null

  const result = data.result

  if (result?.error) {
    return (
      <div className="result-flow result-enter mx-auto w-full max-w-5xl space-y-4 pb-12">
        <div className="quiet-surface rounded-lg p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
              <AlertTriangle aria-hidden="true" className="size-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-destructive">查询失败</p>
              <h1 className="mt-2 break-all font-mono text-2xl font-semibold text-foreground sm:text-3xl">
                {data.query || "查询结果"}
              </h1>
              <p className="mt-4 whitespace-pre-wrap break-words rounded-lg bg-muted/70 p-4 text-sm leading-6 text-muted-foreground">
                {result.error}
              </p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const effective = (result && (result.raw || result.parsed))
    ? result
    : (result?.result && (result.result.raw || result.result.parsed))
      ? result.result
      : (result?.data && (result.data.raw || result.data.parsed))
        ? result.data
        : null
 
  const parsed = effective?.parsed || null
  const queryType = effective?.type || data.type
  const isNetwork = queryType === 'ip' || queryType === 'asn'
  const queryTitle = isNetwork ? effective?.query || data.query : null
  const networkFields = queryType === 'ip'
    ? [["网络名称", parsed?.network_name], ["IP 版本", parsed?.ip_version], ["IP 范围", parsed?.ip_range], ["CIDR 网段", parsed?.cidr], ["所属组织", parsed?.organization], ["注册地区", parsed?.country], ["分配类型", parsed?.network_type], ["注册机构", parsed?.registry], ["记录标识", parsed?.handle], ["状态", parsed?.status]]
    : [["ASN", parsed?.asn], ["网络名称", parsed?.network_name], ["ASN 范围", parsed?.asn_range], ["所属组织", parsed?.organization], ["注册地区", parsed?.country], ["分配类型", parsed?.network_type], ["注册机构", parsed?.registry], ["记录标识", parsed?.handle], ["状态", parsed?.status]]
  const rdapRawPayload: Record<string, any> = {}
  if (effective?.rdapRegistryRaw) rdapRawPayload.registry = effective.rdapRegistryRaw
  if (effective?.rdapRegistrarRaw) rdapRawPayload.registrar = effective.rdapRegistrarRaw
  const raw = Object.keys(rdapRawPayload).length > 0
    ? JSON.stringify(rdapRawPayload, null, 2)
    : effective?.raw || ""

  const pickValue = (...keys: string[]) => {
    if (!parsed) return undefined
    for (const key of keys) {
      const v = (parsed as any)[key]
      if (v === undefined || v === null) continue
      if (typeof v === "string" && v.trim().length === 0) continue
      if (Array.isArray(v) && v.length === 0) continue
      return v
    }
    return undefined
  }

  const getContact = (type: string) => {
      const contacts = parsed?.contacts || parsed?.contact || {}
      return contacts[type] || contacts[type.toLowerCase()] || null
  }

  const normalized = {
    domain: parsed?.domain || parsed?.domainName || parsed?.domain_name,
    registrar: parsed?.registrar || parsed?.sponsoringRegistrar || parsed?.sponsoring_registrar,
    registrarUrl: parsed?.registrarUrl || parsed?.registrar_url,
    registrarIanaId: parsed?.registrarIanaId || parsed?.registrar_iana_id,
    registrarPhone: parsed?.registrarPhone || parsed?.registrar_phone,
    registrarEmail: parsed?.registrarEmail || parsed?.registrar_email,
    whoisServer: parsed?.whoisServer || parsed?.whois_server || parsed?.registrar_whois_server,
    registrarAbuseEmail: parsed?.registrar_abuse_contact_email || parsed?.registrarAbuseContactEmail,
    registrarAbusePhone: parsed?.registrar_abuse_contact_phone || parsed?.registrarAbuseContactPhone,
    
    registrationDate: parsed?.registrationDate || parsed?.creationDate || parsed?.creation_date || parsed?.createdDate || parsed?.registration_time,
    expirationDate: parsed?.expirationDate || parsed?.registryExpiryDate || parsed?.registry_expiry_date || parsed?.expiryDate || parsed?.expiry_date || parsed?.expiration_time || parsed?.expires,
    updatedDate: parsed?.updatedDate || parsed?.updated_date || parsed?.updateDate || parsed?.lastUpdated || parsed?.last_update,
    
    nameServers: (() => {
      const ns = parsed?.nameServers || parsed?.nameServer || parsed?.name_server || parsed?.name_servers || parsed?.nserver
      if (!ns) return []
      if (typeof ns === 'string') return ns.split(/\s+/)
      return Array.isArray(ns) ? ns : [ns]
    })(),
    
    domainStatus: (() => {
      const st = parsed?.domainStatus || parsed?.domain_status || parsed?.status || parsed?.state
      if (!st) return []
      if (typeof st === 'string') return st.split(/\s+/)
      return Array.isArray(st) ? st : [st]
    })(),
    
    dnssec: parsed?.dnssec || parsed?.DNSSEC,
    
    registrant: {
      name: pickValue("registrant_name", "registrant", "registrant_contact", "registrant_contact_name"),
      organization: pickValue("registrant_organization", "registrant_org", "registrant_organization_name"),
      email: pickValue("registrant_email", "registrant_contact_email", "registrant_email_address"),
      phone: pickValue("registrant_phone", "registrant_contact_phone", "registrant_phone_number", "registrant_tel"),
      fax: pickValue("registrant_fax", "registrant_contact_fax"),
      title: pickValue("registrant_title", "registrant_contact_title"),
      role: pickValue("registrant_role", "registrant_contact_role"),
      address: pickValue("registrant_address", "registrant_contact_address"),
      street: pickValue("registrant_street", "registrant_street_address", "registrant_contact_street"),
      city: pickValue("registrant_city", "registrant_contact_city"),
      state: pickValue("registrant_state", "registrant_province", "registrant_contact_state"),
      postalCode: pickValue("registrant_postal_code", "registrant_zip", "registrant_contact_postal_code"),
      country: pickValue("registrant_country", "registrant_country_code"),
      ...getContact("registrant")
    },
    admin: {
      name: pickValue("admin_name", "administrative_contact", "admin", "admin_contact_name", "administrative_contact_name"),
      organization: pickValue("admin_organization", "admin_org", "administrative_contact_organization"),
      email: pickValue("admin_email", "admin_contact_email", "administrative_contact_email"),
      phone: pickValue("admin_phone", "admin_contact_phone", "administrative_contact_phone"),
      fax: pickValue("admin_fax", "admin_contact_fax", "administrative_contact_fax"),
      title: pickValue("admin_title", "administrative_contact_title"),
      role: pickValue("admin_role", "administrative_contact_role"),
      address: pickValue("admin_address", "administrative_contact_address"),
      street: pickValue("admin_street", "admin_street_address", "administrative_contact_street"),
      city: pickValue("admin_city", "administrative_contact_city"),
      state: pickValue("admin_state", "admin_province", "administrative_contact_state"),
      postalCode: pickValue("admin_postal_code", "admin_zip", "administrative_contact_postal_code"),
      country: pickValue("admin_country", "administrative_contact_country"),
      ...getContact("admin")
    },
    tech: {
      name: pickValue("tech_name", "technical_contact", "tech", "tech_contact_name"),
      organization: pickValue("tech_organization", "tech_org", "technical_contact_organization"),
      email: pickValue("tech_email", "tech_contact_email", "technical_contact_email"),
      phone: pickValue("tech_phone", "tech_contact_phone", "technical_contact_phone"),
      fax: pickValue("tech_fax", "tech_contact_fax", "technical_contact_fax"),
      title: pickValue("tech_title", "technical_contact_title"),
      role: pickValue("tech_role", "technical_contact_role"),
      address: pickValue("tech_address", "technical_contact_address"),
      street: pickValue("tech_street", "tech_street_address", "technical_contact_street"),
      city: pickValue("tech_city", "technical_contact_city"),
      state: pickValue("tech_state", "tech_province", "technical_contact_state"),
      postalCode: pickValue("tech_postal_code", "tech_zip", "technical_contact_postal_code"),
      country: pickValue("tech_country", "technical_contact_country"),
      ...getContact("tech")
    },
    billing: {
      name: pickValue("billing_name", "billing_contact_name"),
      organization: pickValue("billing_organization", "billing_org", "billing_contact_organization"),
      email: pickValue("billing_email", "billing_contact_email"),
      phone: pickValue("billing_phone", "billing_contact_phone"),
      fax: pickValue("billing_fax", "billing_contact_fax"),
      title: pickValue("billing_title", "billing_contact_title"),
      role: pickValue("billing_role", "billing_contact_role"),
      address: pickValue("billing_address", "billing_contact_address"),
      street: pickValue("billing_street", "billing_street_address", "billing_contact_street"),
      city: pickValue("billing_city", "billing_contact_city"),
      state: pickValue("billing_state", "billing_province", "billing_contact_state"),
      postalCode: pickValue("billing_postal_code", "billing_zip", "billing_contact_postal_code"),
      country: pickValue("billing_country", "billing_contact_country"),
      ...getContact("billing")
    }
  }

  const daysRemaining = isNetwork ? null : calculateDaysRemaining(normalized.expirationDate)
  const expiryTone: StatusTone | null = daysRemaining === null ? null : daysRemaining <= 0 ? "danger" : daysRemaining <= 30 ? "warn" : "ok"
  // Only render contact cards that actually carry data, so the row never leaves an orphaned column.
  const contactCards = [
    { title: '管理员', contact: normalized.admin },
    { title: '技术联系', contact: normalized.tech },
    isNetwork
      ? { title: '滥用投诉', contact: { email: parsed?.abuse_email, phone: parsed?.abuse_phone } as Record<string, any> }
      : { title: '账单联系', contact: normalized.billing },
  ].filter(card => hasContactData(card.contact))
  const contactColumns = contactCards.length >= 3 ? 'md:grid-cols-2 xl:grid-cols-3' : contactCards.length === 2 ? 'md:grid-cols-2' : ''
  const allFields = Object.entries(parsed || {}).filter(([, value]) => {
    if (value === undefined || value === null) return false
    if (typeof value === "string") return value.trim().length > 0
    if (Array.isArray(value)) return value.length > 0
    return true
  })

  const sourceLabel = (() => {
    switch (effective?.dataSource) {
      case "rdap-registrar": return "RDAP · 注册商"
      case "rdap-registry": return "RDAP · 注册局"
      case "registrar": return "WHOIS · 注册商"
      case "registry": return "WHOIS · 注册局"
      case "standard": return "WHOIS"
      case "rdap-rir": return `RDAP · ${parsed?.registry || '区域注册机构'}`
      case "whois-rir": return `WHOIS · ${parsed?.registry || '区域注册机构'}`
      default: return null
    }
  })()

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(raw || JSON.stringify(data, null, 2))
      setCopied(true)
      setCopyError(false)
      if (copyResetTimer.current) clearTimeout(copyResetTimer.current)
      copyResetTimer.current = setTimeout(() => setCopied(false), 1500)
    } catch {
      setCopied(false)
      setCopyError(true)
    }
  }

  const handleExport = (format: 'json' | 'csv') => {
      let content = ""
      let type = ""
      let filename = exportBasename(queryTitle || normalized.domain || data.query || 'query')

      if (format === 'json') {
          content = JSON.stringify(data, null, 2)
          type = "application/json"
          filename += ".json"
      } else {
          const rows = isNetwork ? [
              ["字段", "值"],
              [queryType === 'ip' ? 'IP / CIDR' : 'ASN', queryTitle],
              ...allFields.map(([key, value]) => [key, formatDisplayValue(value)]),
              ["原始数据", raw],
          ] : [
              ["字段", "值"],
              ["域名", normalized.domain],
              ["注册商", normalized.registrar],
              ["注册时间", normalized.registrationDate],
              ["到期时间", normalized.expirationDate],
              ["更新时间", normalized.updatedDate],
              ["DNS 服务器", normalized.nameServers.join("; ")],
              ["状态", normalized.domainStatus.join("; ")],
              ["注册人名称", normalized.registrant.name || normalized.registrant.organization || ""],
              ["注册人邮箱", normalized.registrant.email || ""],
              ...allFields.map(([key, value]) => [key, formatDisplayValue(value)]),
              ["原始数据", raw]
          ]
          content = csvContent(rows)
          type = "text/csv"
          filename += ".csv"
      }

      downloadBlob(new Blob([content], { type }), filename)
  }

  const handleImageExport = async () => {
    if (!resultRef.current || exportInProgress.current) return
    exportInProgress.current = true
    setExportingImage(true)
    setExportError('')
    try {
      await exportResultImage(resultRef.current, queryTitle || normalized.domain || data.query || 'query')
    } catch (error) {
      setExportError(error instanceof Error ? error.message : '图片导出失败，请重试。')
    } finally {
      exportInProgress.current = false
      setExportingImage(false)
    }
  }

  const displayQuery = queryTitle || normalized.domain || data.query || "查询结果"
  const objectType = queryType === 'asn' ? 'ASN' : queryType === 'ip'
    ? String(displayQuery).includes('/') ? 'CIDR 网段' : 'IP 地址'
    : '域名'
  const summaryOrganization = isNetwork ? parsed?.organization || parsed?.network_name : normalized.registrar
  const dateFields = [
    { label: '注册时间', value: normalized.registrationDate },
    ...(!isNetwork ? [{ label: '过期时间', value: normalized.expirationDate }] : []),
    { label: '更新时间', value: normalized.updatedDate },
  ].filter(field => formatDisplayValue(field.value).trim().length > 0)
  // The right rail stacks dates and the holder card; without either, the main card takes the full width.
  const hasSideColumn = !isNetwork || dateFields.length > 0 || hasContactData(normalized.registrant)
  const registrarHref = (() => {
    if (typeof normalized.registrarUrl !== 'string') return null
    try {
      const url = new URL(normalized.registrarUrl)
      return ['http:', 'https:'].includes(url.protocol) ? url.href : null
    } catch {
      return null
    }
  })()

  return (
    <div ref={resultRef} className="result-flow mx-auto w-full min-w-0 space-y-4 pb-10">
      <section aria-label="查询结果摘要" className="result-banner quiet-surface result-enter min-w-0 overflow-hidden rounded-xl" style={enterStyle(0)}>
        <div className="min-w-0 px-5 py-6 sm:px-6 sm:py-7">
          <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <StatusDot tone="ok" />
              查询完成
            </span>
            <span className="h-3 w-px bg-border" aria-hidden="true" />
            <span className="text-muted-foreground">{objectType}</span>
          </div>
          <h1 className="break-all font-mono text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            {displayQuery}
          </h1>
          {summaryOrganization && <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-muted-foreground [overflow-wrap:anywhere]">{formatDisplayValue(summaryOrganization)}</p>}
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs leading-5 text-muted-foreground">
            {sourceLabel && <span className="inline-flex min-w-0 items-center gap-1.5 [overflow-wrap:anywhere]"><Server aria-hidden="true" className="size-3.5 shrink-0" />{sourceLabel}</span>}
            {data.timestamp && <span className="inline-flex min-w-0 items-center gap-1.5"><Clock3 aria-hidden="true" className="size-3.5 shrink-0" /><span>查询时间：<time dateTime={data.timestamp}>{formatDate(data.timestamp)}</time></span></span>}
            {daysRemaining !== null && expiryTone && (
              <Badge variant="secondary" className={cn(
                "whitespace-normal rounded-md px-2 py-0.5 text-xs font-normal",
                expiryTone === "ok" && "bg-status-ok/10",
                expiryTone === "warn" && "bg-status-warn/12",
                expiryTone === "danger" && "bg-status-danger/10"
              )}>
                <StatusDot tone={expiryTone} />
                {daysRemaining > 0 ? `距到期 ${daysRemaining} 天` : '已过期'}
              </Badge>
            )}
          </div>
        </div>
        <div data-export-ignore role="group" aria-label="查询结果操作" className="grid grid-cols-2 gap-2 border-t border-border/60 bg-muted/20 p-3 sm:flex sm:flex-wrap sm:px-5 sm:py-3">
          <Button type="button" variant="outline" size="sm" className="min-h-11 px-3" onClick={handleImageExport} disabled={exportingImage} aria-busy={exportingImage}>
            {exportingImage ? <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" /> : <ImageDown aria-hidden="true" className="size-4" />}
            {exportingImage ? '正在生成图片' : '导出图片'}
          </Button>
          <Button type="button" variant="outline" size="sm" className="min-h-11 px-3" onClick={() => handleExport('json')} title="下载完整 JSON 查询结果">
            <Download aria-hidden="true" className="size-4" />JSON
          </Button>
          <Button type="button" variant="outline" size="sm" className="min-h-11 px-3" onClick={() => handleExport('csv')} title="下载完整 CSV 查询结果">
            <Download aria-hidden="true" className="size-4" />CSV
          </Button>
          <Button type="button" variant="secondary" size="sm" className="min-h-11 px-3 sm:ml-auto" onClick={handleCopy} title="复制原始查询数据">
            <CopyFeedbackIcon state={copied ? "copied" : copyError ? "failed" : "idle"} />
            {copied ? '已复制' : copyError ? '复制失败，请重试' : '复制'}
          </Button>
        </div>
      </section>

      <p data-export-ignore role="status" aria-live="polite" className="sr-only">{copied ? '原始查询数据已复制到剪贴板' : exportingImage ? '正在生成查询结果图片' : ''}</p>
      {copyError && <p data-export-ignore role="alert" className="px-1 text-sm leading-6 text-destructive">复制失败，请允许剪贴板访问后重试。</p>}
      {exportError && <p data-export-ignore role="alert" className="px-1 text-sm leading-6 text-destructive">{exportError}</p>}

      {queryType === 'domain' && (
        <div className="result-enter" style={enterStyle(1)}>
          <RegistrarPricing domain={data.query} registrar={normalized.registrar} registrarUrl={normalized.registrarUrl} registrarIanaId={normalized.registrarIanaId} />
        </div>
      )}

      <div className="grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-12">
        {isNetwork ? (
          <Card className={cn("result-enter min-w-0 gap-0 py-0", hasSideColumn ? "lg:col-span-7" : "lg:col-span-12")} style={enterStyle(2)}>
            <CardHeader className="border-b border-border/60 px-5 py-4 sm:px-5">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                <Globe aria-hidden="true" className="size-4 text-primary" />
                {queryType === 'ip' ? 'IP 信息' : 'ASN 信息'}
              </CardTitle>
              <CardDescription className="text-xs leading-5">{queryType === 'ip' ? '地址范围、所属组织与分配信息' : '自治系统、所属组织与注册信息'}</CardDescription>
            </CardHeader>
            <CardContent className="grid min-w-0 gap-x-7 px-5 py-1 sm:grid-cols-2 sm:px-5">
              {networkFields.filter(([, value]) => formatDisplayValue(value)).map(([label, value]) => (
                <div key={label} className="min-w-0 border-b border-border/40 py-4 last:border-0 sm:[&:nth-last-child(-n+2)]:border-0">
                  <p className="mb-1.5 text-xs text-muted-foreground">{label}</p>
                  <p className={cn("whitespace-pre-wrap text-sm leading-6 [overflow-wrap:anywhere]", ['IP 范围', 'CIDR 网段', 'ASN', 'ASN 范围', '记录标识'].includes(label) && 'font-mono')}>{formatDisplayValue(value)}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        ) : (
          <Card className={cn("result-enter min-w-0 gap-0 py-0", hasSideColumn ? "lg:col-span-7" : "lg:col-span-12")} style={enterStyle(2)}>
            <CardHeader className="border-b border-border/60 px-5 py-4 sm:px-5">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                <Globe aria-hidden="true" className="size-4 text-primary" />域名信息
              </CardTitle>
              <CardDescription className="text-xs leading-5">注册商、状态与名称服务器</CardDescription>
            </CardHeader>
            <CardContent className="grid min-w-0 gap-6 px-5 py-5 sm:px-5 md:grid-cols-2">
              <div className="min-w-0">
                <p className="mb-2 text-xs text-muted-foreground">注册商</p>
                <p className="whitespace-pre-wrap text-sm font-medium leading-6 [overflow-wrap:anywhere]">{formatDisplayValue(normalized.registrar) || '未返回注册商信息'}</p>
                {registrarHref && (
                  <a href={registrarHref} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1.5 rounded-md text-xs text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    访问注册商<ExternalLink aria-hidden="true" className="size-3" /><span className="sr-only">（在新标签页打开）</span>
                  </a>
                )}
                {normalized.registrarIanaId && <p className="mt-1 break-all font-mono text-xs leading-5 text-muted-foreground">IANA ID: {formatDisplayValue(normalized.registrarIanaId)}</p>}
                {(normalized.registrarAbuseEmail || normalized.registrarAbusePhone) && (
                  <div className="mt-4 space-y-1 border-t border-border/60 pt-4">
                    <p className="mb-2 text-xs text-muted-foreground">滥用投诉</p>
                    {normalized.registrarAbuseEmail && <p className="whitespace-pre-wrap break-all font-mono text-xs leading-6">{formatDisplayValue(normalized.registrarAbuseEmail)}</p>}
                    {normalized.registrarAbusePhone && <p className="whitespace-pre-wrap break-all font-mono text-xs leading-6">{formatDisplayValue(normalized.registrarAbusePhone)}</p>}
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <p className="mb-2 text-xs text-muted-foreground">域名状态</p>
                <TooltipProvider delayDuration={180}>
                  <div className="flex flex-wrap gap-2">
                    {normalized.domainStatus.length > 0 ? normalized.domainStatus.map((status: string, i: number) => {
                      const info = getStatusInfo(status)
                      return (
                        <Tooltip key={`${status}-${i}`}>
                          <TooltipTrigger type="button" className={cn(
                            "inline-flex min-h-11 max-w-full cursor-help items-center gap-1.5 rounded-md px-2.5 py-1.5 text-left text-xs leading-5 [overflow-wrap:anywhere] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            info.severity === 0 && "bg-primary/10 text-primary",
                            info.severity === 1 && "bg-secondary text-secondary-foreground",
                            info.severity === 2 && "bg-amber-500/10 text-amber-800 dark:text-amber-300",
                            info.severity >= 3 && "bg-destructive/10 text-destructive"
                          )}>
                            <StatusDot tone={statusTone(info.severity)} />
                            {info.label}
                          </TooltipTrigger>
                          <TooltipContent className="max-w-64 text-xs leading-5"><p>{info.description || info.code}</p></TooltipContent>
                        </Tooltip>
                      )
                    }) : <p className="text-sm leading-6 text-muted-foreground">未返回状态信息</p>}
                  </div>
                </TooltipProvider>
              </div>
              <div className="min-w-0 border-t border-border/60 pt-5 md:col-span-2">
                <p className="mb-3 text-xs text-muted-foreground">DNS 服务器</p>
                <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
                  {normalized.nameServers.map((ns: string, i: number) => (
                    <NameServerRow key={`${ns}-${i}`} value={formatDisplayValue(ns)} />
                  ))}
                  {normalized.nameServers.length === 0 && <p className="text-sm leading-6 text-muted-foreground">未返回名称服务器信息</p>}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {hasSideColumn && (
          <div className="result-enter flex min-w-0 flex-col gap-4 lg:col-span-5" style={enterStyle(3)}>
            {dateFields.length > 0 && (
              <Card className="min-w-0 gap-0 py-0">
                <CardHeader className="border-b border-border/60 px-5 py-4 sm:px-5">
                  <CardTitle className="flex items-center gap-2 text-sm font-medium"><Calendar aria-hidden="true" className="size-4 text-primary" />关键日期</CardTitle>
                  <CardDescription className="text-xs leading-5">{isNetwork ? '网络资源登记时间' : '注册生命周期'}</CardDescription>
                </CardHeader>
                <CardContent className="divide-y divide-border/40 px-5 sm:px-5">
                  {dateFields.map(({ label, value }) => (
                    <div key={label} className="min-w-0 py-4">
                      <p className="mb-1.5 text-xs text-muted-foreground">{label}</p>
                      <p className="whitespace-pre-wrap font-mono text-sm leading-6 [overflow-wrap:anywhere]">{formatDate(value)}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
            <ContactCard title={isNetwork ? '资源持有人' : '注册人'} contact={normalized.registrant} alwaysShow={!isNetwork} />
          </div>
        )}
      </div>

      {contactCards.length > 0 && (
        <div className={cn("result-enter grid min-w-0 grid-cols-1 gap-4", contactColumns)} style={enterStyle(4)}>
          {contactCards.map(({ title, contact }) => <ContactCard key={title} title={title} contact={contact} />)}
        </div>
      )}

      {/* Keep every registry-specific field mounted for complete image exports. */}
      {allFields.length > 0 && (
        <div className="result-enter" style={enterStyle(5)}>
          <ResultDisclosure title="全部查询字段" count={allFields.length}>
            <div className="grid min-w-0 grid-cols-1 gap-x-8 px-5 sm:grid-cols-2">
              {allFields.map(([key, value]) => (
                <div key={key} className="min-w-0 border-b border-border/40 py-4 last:border-b-0 sm:[&:nth-last-child(-n+2)]:border-b-0">
                  <p className="break-all font-mono text-xs leading-5 text-muted-foreground">{key}</p>
                  <p className="mt-1.5 whitespace-pre-wrap text-sm leading-6 text-foreground [overflow-wrap:anywhere]">{formatDisplayValue(value)}</p>
                </div>
              ))}
            </div>
          </ResultDisclosure>
        </div>
      )}
      <div className="result-enter" style={enterStyle(6)}>
        <ResultDisclosure title="原始查询数据" excludeFromImage>
          <div tabIndex={0} role="region" aria-label="原始查询数据内容" className="max-h-[500px] overflow-auto bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
            <pre className="whitespace-pre-wrap break-all p-5 font-mono text-xs leading-6 text-foreground/80 selection:bg-primary/20 sm:p-6">{raw || JSON.stringify(data, null, 2)}</pre>
          </div>
        </ResultDisclosure>
      </div>
      <p className="result-enter px-1 text-xs leading-5 text-muted-foreground" style={enterStyle(7)}>信息来自注册机构公开记录，可能受到隐私保护或更新延迟的影响。{isNetwork && '注册地区表示资源登记信息。'}</p>
    </div>
  )
}
