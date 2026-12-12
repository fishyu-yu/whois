/**
 * 文件：src/components/whois-result.tsx
 * 用途：Whois 查询结果展示组件
 * 修改记录：
 * - 2025-12-15: 重构为现代 UI 风格
 * - 2025-12-15: 完善详细信息展示，包括联系人、注册商等，并增加导出功能
 * - 2025-12-16: 极简主义设计重构 (Apple Style)
 */
"use client"

import { useRef, useState, type CSSProperties, type MouseEventHandler } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { Globe, Server, Calendar, User, Mail, Phone, MapPin, Download, AlertTriangle, CircleCheck, ExternalLink, ImageDown, Clock3, RotateCw } from "lucide-react"
import { queryKind } from "@/components/query-kind"
import { CopyFeedbackIcon, DnsCopyRow, useCopyFeedback } from "@/components/copy-feedback"
import { cn } from "@/lib/utils"
import { csvContent, downloadBlob, exportBasename, exportResultImage } from "@/lib/export-utils"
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
  onRetry: MouseEventHandler<HTMLButtonElement>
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

function contactFields(contact: Record<string, any> | null) {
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
  const fields = { name, org, email, phone, fax, titleText, role, street, city, state, postalCode, country }
  return Object.values(fields).some(value => formatDisplayValue(value).trim().length > 0) ? fields : null
}

interface ContactCardProps {
  title: string
  fields: ReturnType<typeof contactFields>
  style: CSSProperties
}

function ContactCard({ title, fields, style }: ContactCardProps) {
  const { name, org, email, phone, fax, titleText, role, street, city, state, postalCode, country } = fields ?? {}
  return (
    <Card style={style} className="result-enter min-w-0 gap-0 py-0">
      <CardHeader className="border-b border-border/60 px-5 py-4 sm:px-5">
        <CardTitle className="flex items-center gap-2 text-sm font-medium">
          <User aria-hidden="true" className="size-4 text-muted-foreground" />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="min-w-0 space-y-4 px-5 py-5 text-sm sm:px-5">
        {fields ? (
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

export function WhoisResult({ data, onRetry }: WhoisResultProps) {
  const { status: copyStatus, copy } = useCopyFeedback()
  const copied = copyStatus === 'copied'
  const copyError = copyStatus === 'error'
  const [exportingImage, setExportingImage] = useState(false)
  const [exportError, setExportError] = useState('')
  const resultRef = useRef<HTMLDivElement>(null)
  const exportInProgress = useRef(false)

  if (!data || !data.result) return null

  const result = data.result

  if (result?.error) {
    return (
      <section className="result-flow result-banner quiet-surface min-w-0 rounded-2xl p-5 sm:p-7" data-result-error aria-labelledby="failed-query">
        <div className="flex items-start gap-3 sm:gap-4">
          <span className="lookup-glyph" data-glyph="error">
            <AlertTriangle aria-hidden="true" className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="mb-1 text-sm font-semibold text-destructive">查询失败</p>
            <h1 id="failed-query" className="font-mono text-2xl font-semibold wrap-anywhere sm:text-3xl">
              {data.query || "查询结果"}
            </h1>
          </div>
        </div>
        <p role="alert" className="mt-4 whitespace-pre-wrap rounded-lg bg-muted px-3.5 py-3 text-sm leading-relaxed text-muted-foreground">
          {result.error}
        </p>
        <Button type="button" variant="outline" className="mt-4 text-signal" onClick={onRetry}>
          <RotateCw aria-hidden="true" /> 重试查询
        </Button>
      </section>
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

  const handleCopy = () => copy(raw || JSON.stringify(data, null, 2))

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
  const { label: objectType, Icon: ObjectIcon } = queryKind(queryType, String(displayQuery))
  const summaryOrganization = isNetwork ? parsed?.organization || parsed?.network_name : normalized.registrar
  const dateFields = [
    { label: '注册时间', value: normalized.registrationDate },
    ...(!isNetwork ? [{ label: '过期时间', value: normalized.expirationDate }] : []),
    { label: '更新时间', value: normalized.updatedDate },
  ].filter(field => formatDisplayValue(field.value).trim().length > 0)
  const registrarHref = (() => {
    if (typeof normalized.registrarUrl !== 'string') return null
    try {
      const url = new URL(normalized.registrarUrl)
      return ['http:', 'https:'].includes(url.protocol) ? url.href : null
    } catch {
      return null
    }
  })()

  const contacts = [
    { title: isNetwork ? '资源持有人' : '注册人', fields: contactFields(normalized.registrant), alwaysShow: !isNetwork },
    { title: '管理员', fields: contactFields(normalized.admin) },
    { title: '技术联系', fields: contactFields(normalized.tech) },
    isNetwork
      ? { title: '滥用投诉', fields: contactFields({ email: parsed?.abuse_email, phone: parsed?.abuse_phone }) }
      : { title: '账单联系', fields: contactFields(normalized.billing) },
  ].filter(contact => contact.alwaysShow || contact.fields)

  // Allocate slots in render order; absent cards, alerts and live regions take no slot.
  let step = 0
  const nextEntrance = () => ({ '--result-delay': `${step++ * 50}ms` } as CSSProperties)

  return (
    <div ref={resultRef} className="result-flow grid w-full min-w-0 gap-[var(--panel-gap)] pb-4">
      <section aria-label="查询结果摘要" style={nextEntrance()} className="result-enter result-banner quiet-surface min-w-0 overflow-hidden rounded-2xl">
        <div className="result-summary min-w-0 px-5 py-5 sm:px-7 sm:py-7">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-2.5 py-1.5 font-medium text-signal">
              <ObjectIcon aria-hidden="true" className="size-3.5" /> {objectType}
            </span>
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <CircleCheck aria-hidden="true" className="size-3.5 text-signal" /> 查询完成
            </span>
          </div>
          <h1 className="mt-3.5 font-mono text-[clamp(1.375rem,3.8vw,2.25rem)] leading-tight font-semibold tracking-tight wrap-anywhere">
            {displayQuery}
          </h1>
          {summaryOrganization && <p className="mt-2 whitespace-pre-wrap text-base leading-6 text-muted-foreground">{formatDisplayValue(summaryOrganization)}</p>}
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs leading-5 text-muted-foreground">
            {sourceLabel && <span className="inline-flex min-w-0 items-center gap-1.5 [overflow-wrap:anywhere]"><Server aria-hidden="true" className="size-3.5 shrink-0" />{sourceLabel}</span>}
            {data.timestamp && <span className="inline-flex min-w-0 items-center gap-1.5"><Clock3 aria-hidden="true" className="size-3.5 shrink-0" /><span>查询时间：<time dateTime={data.timestamp}>{formatDate(data.timestamp)}</time></span></span>}
            {daysRemaining !== null && (
              <Badge variant="secondary" className={cn(
                "whitespace-normal rounded-md px-2 py-0.5 text-xs font-normal",
                daysRemaining < 30 && "bg-destructive/10 text-destructive"
              )}>
                {daysRemaining > 0 ? `距到期 ${daysRemaining} 天` : '已过期'}
              </Badge>
            )}
          </div>
        </div>
        <div data-export-ignore role="group" aria-label="查询结果操作" className="result-actions grid grid-cols-2 gap-2 border-t border-border bg-muted/55 p-3 sm:flex sm:flex-wrap sm:px-7">
          <Button type="button" variant="outline" size="sm" className="min-h-11 px-3" onClick={handleImageExport} disabled={exportingImage} aria-busy={exportingImage}>
            {exportingImage ? <Clock3 aria-hidden="true" className="size-4" /> : <ImageDown aria-hidden="true" className="size-4" />}
            {exportingImage ? '正在生成图片' : '导出图片'}
          </Button>
          <Button type="button" variant="outline" size="sm" className="min-h-11 px-3" onClick={() => handleExport('json')} title="下载完整 JSON 查询结果">
            <Download aria-hidden="true" className="size-4" />JSON
          </Button>
          <Button type="button" variant="outline" size="sm" className="min-h-11 px-3" onClick={() => handleExport('csv')} title="下载完整 CSV 查询结果">
            <Download aria-hidden="true" className="size-4" />CSV
          </Button>
          <Button type="button" variant="secondary" size="sm" className="min-h-11 min-w-0 px-2.5 whitespace-normal active:translate-y-0 sm:ml-auto" onClick={handleCopy} title="复制原始查询数据">
            <CopyFeedbackIcon copied={copied} />
            {copied ? '已复制' : copyError ? '复制失败，请重试' : '复制'}
          </Button>
        </div>
      </section>

      <p data-export-ignore role="status" aria-live="polite" className="sr-only">{copied ? '原始查询数据已复制到剪贴板' : exportingImage ? '正在生成查询结果图片' : ''}</p>
      {copyError && <p data-export-ignore role="alert" className="px-1 text-sm leading-6 text-destructive">复制失败，请允许剪贴板访问后重试。</p>}
      {exportError && <p data-export-ignore role="alert" className="px-1 text-sm leading-6 text-destructive">{exportError}</p>}

      {queryType === 'domain' && <RegistrarPricing style={nextEntrance()} domain={data.query} registrar={normalized.registrar} registrarUrl={normalized.registrarUrl} registrarIanaId={normalized.registrarIanaId} />}

      <div className="grid min-w-0 grid-cols-1 gap-[var(--panel-gap)] lg:grid-cols-3">
        {isNetwork ? (
          <Card style={nextEntrance()} className={cn("result-enter min-w-0 gap-0 py-0", dateFields.length ? "lg:col-span-2" : "lg:col-span-3")}>
            <CardHeader className="border-b border-border/60 px-5 py-4 sm:px-5">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                <Globe aria-hidden="true" className="size-4 text-signal" />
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
          <Card style={nextEntrance()} className={cn("result-enter min-w-0 gap-0 py-0", dateFields.length ? "lg:col-span-2" : "lg:col-span-3")}>
            <CardHeader className="border-b border-border/60 px-5 py-4 sm:px-5">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                <Globe aria-hidden="true" className="size-4 text-signal" />域名信息
              </CardTitle>
              <CardDescription className="text-xs leading-5">注册商、状态与名称服务器</CardDescription>
            </CardHeader>
            <CardContent className="grid min-w-0 gap-6 px-5 py-5 sm:px-5 md:grid-cols-2">
              <div className="min-w-0">
                <p className="mb-2 text-xs text-muted-foreground">注册商</p>
                <p className="whitespace-pre-wrap text-sm font-medium leading-6 [overflow-wrap:anywhere]">{formatDisplayValue(normalized.registrar) || '未返回注册商信息'}</p>
                {registrarHref && (
                  <a href={registrarHref} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1.5 rounded-md text-xs text-signal underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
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
                            "min-h-11 max-w-full cursor-help rounded-md px-2.5 py-1.5 text-left text-xs leading-5 [overflow-wrap:anywhere] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            info.severity === 0 && "bg-accent text-signal",
                            info.severity === 1 && "bg-secondary text-secondary-foreground",
                            info.severity === 2 && "border border-dashed border-foreground/60 text-foreground",
                            info.severity >= 3 && "bg-destructive/10 text-destructive"
                          )}>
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
                    <DnsCopyRow key={`${ns}-${i}`} value={formatDisplayValue(ns)} />
                  ))}
                  {normalized.nameServers.length === 0 && <p className="text-sm leading-6 text-muted-foreground">未返回名称服务器信息</p>}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {dateFields.length > 0 && (
          <Card style={nextEntrance()} className="result-enter min-w-0 gap-0 py-0">
            <CardHeader className="border-b border-border/60 px-5 py-4 sm:px-5">
              <CardTitle className="flex items-center gap-2 text-sm font-medium"><Calendar aria-hidden="true" className="size-4 text-signal" />关键日期</CardTitle>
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
      </div>

      {contacts.length > 0 && <div className="result-contacts grid min-w-0 grid-cols-1 gap-[var(--panel-gap)] md:grid-cols-2">
        {contacts.map(({ title, fields }) => <ContactCard key={title} title={title} fields={fields} style={nextEntrance()} />)}
      </div>}

      {/* Keep every registry-specific field mounted for complete image exports. */}
      {allFields.length > 0 && (
        <ResultDisclosure style={nextEntrance()} title="全部查询字段" count={allFields.length}>
          <div className="grid min-w-0 grid-cols-1 gap-x-8 px-5 sm:grid-cols-2">
            {allFields.map(([key, value]) => (
              <div key={key} className="min-w-0 border-b border-border/40 py-4 last:border-b-0 sm:[&:nth-last-child(-n+2)]:border-b-0">
                <p className="break-all font-mono text-xs leading-5 text-muted-foreground">{key}</p>
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-6 text-foreground [overflow-wrap:anywhere]">{formatDisplayValue(value)}</p>
              </div>
            ))}
          </div>
        </ResultDisclosure>
      )}
      <ResultDisclosure style={nextEntrance()} title="原始查询数据" excludeFromImage>
        <div tabIndex={0} role="region" aria-label="原始查询数据内容" className="max-h-[500px] overflow-auto bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
          <pre className="whitespace-pre-wrap break-all p-5 font-mono text-xs leading-6 text-foreground/80 selection:bg-primary/20 sm:p-6">{raw || JSON.stringify(data, null, 2)}</pre>
        </div>
      </ResultDisclosure>
      <p className="px-1 text-xs leading-5 text-muted-foreground">信息来自注册机构公开记录，可能受到隐私保护或更新延迟的影响。{isNetwork && '注册地区表示资源登记信息。'}</p>
    </div>
  )
}
