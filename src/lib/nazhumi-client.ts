import { isRecord, matchRegistrar, quoteUrl, readDirectory, readQuote, type PricingInput, type RegistrarQuote } from './nazhumi'

const DIRECTORY_URL = 'https://www.nazhumi.com/api/registrars'
const DIRECTORY_TTL = 60 * 60 * 1000
const QUOTE_TTL = 5 * 60 * 1000

export async function readLimitedJson(message: Request | Response, maxBytes: number): Promise<unknown> {
  if (!message.body) throw new Error('缺少 JSON')
  const reader = message.body.getReader()
  const chunks: Uint8Array[] = []
  let bytes = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > maxBytes) {
        void reader.cancel().catch(() => {})
        throw new Error('JSON 超出大小限制')
      }
      chunks.push(value)
    }
    return JSON.parse(Buffer.concat(chunks, bytes).toString('utf8'))
  } finally { reader.releaseLock() }
}

// Keep only plain data across requests, not streams, timers, or pending fetches
// that belong to a particular request on Workers. Cold isolates simply refetch.
export function createPricingClient(fetcher: typeof fetch = (...args) => fetch(...args), now = Date.now, timeoutMs = 3000) {
  let directory: { rows: ReturnType<typeof readDirectory>; expires: number } | null = null
  const quotes = new Map<string, { value: RegistrarQuote | null; expires: number }>()

  async function getData(url: string) {
    const abort = new AbortController()
    const timer = setTimeout(() => abort.abort(), timeoutMs)
    try {
      const response = await fetcher(url, {
        headers: { Accept: 'application/json' }, cache: 'no-store', redirect: 'error', signal: abort.signal,
      })
      if (!response.ok) throw new Error('报价源不可用')
      const json = await readLimitedJson(response, 128 * 1024)
      if (!isRecord(json) || json.code !== 100 || !isRecord(json.data)) throw new Error('报价源响应无效')
      return json.data
    } finally { clearTimeout(timer); abort.abort() }
  }

  return async function lookup(input: PricingInput): Promise<RegistrarQuote | null> {
    const { suffix } = input
    if (!suffix || (!input.registrar && !input.registrarIanaId)) return null
    if (!directory || directory.expires <= now()) {
      const rows = readDirectory(await getData(DIRECTORY_URL))
      directory = { rows, expires: now() + DIRECTORY_TTL }
      quotes.clear() // A refreshed directory can rename or deactivate a registrar.
    }
    const row = matchRegistrar(directory.rows, input)
    if (!row) return null
    // The source receives only a known directory code and ICANN public suffix.
    // No user-provided URL, full domain, WHOIS text, headers or credentials.
    const url = quoteUrl(row.key, suffix)
    const cached = quotes.get(url)
    if (cached && cached.expires > now()) return cached.value
    const value = readQuote(await getData(url), row, suffix)
    quotes.delete(url)
    if (quotes.size >= 256) quotes.delete(quotes.keys().next().value!)
    quotes.set(url, { value, expires: now() + QUOTE_TTL })
    return value
  }
}
