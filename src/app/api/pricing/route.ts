import { parsePricingInput, type PricingInput } from '@/lib/nazhumi'
import { createPricingClient, readLimitedJson } from '@/lib/nazhumi-client'

export const runtime = 'nodejs'
const lookup = createPricingClient()

// Independent of /api/whois: the price source never delays a registration query.
export async function POST(request: Request) {
  let input: PricingInput
  try {
    input = parsePricingInput(await readLimitedJson(request, 8 * 1024))
  } catch {
    return Response.json({ quote: null, error: '无效的域名或注册商信息' }, { status: 400 })
  }
  try {
    return Response.json({ quote: await lookup(input) })
  } catch {
    return Response.json({ quote: null, error: '报价来源暂不可用' }, { status: 502 })
  }
}
