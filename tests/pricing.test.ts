import assert from 'node:assert/strict'
import { test } from 'node:test'
import { POST } from '../src/app/api/pricing/route'
import { matchRegistrar, parsePricingInput, quoteUrl, readDirectory, readQuote } from '../src/lib/nazhumi'
import { createPricingClient } from '../src/lib/nazhumi-client'

const cf = { key: 'cloudflare', name: 'Cloudflare', active: true, url: 'https://www.cloudflare.com/' }
const nc = { key: 'namecheap', name: 'namecheap', active: true, url: 'https://www.namecheap.com/' }
const ali = { key: 'aliyun', name: '阿里云', active: true, url: 'https://wanwang.aliyun.com/' }
const row = { currency: 'usd', register: 6.98, renew: 'n/a', transfer: 0, register_cny: 46.52,
  register_eff_cny: 20, updatedtime: '2026-11-30 21:37:18' }
const point = { registrar: nc.key, registrarname: nc.name, domain: 'co.uk', price: row }
const base = { domain: 'shop.example.co.uk', registrar: 'NameCheap, Inc.', registrarIanaId: '1068' }
const input = parsePricingInput(base)
const directory = 'https://www.nazhumi.com/api/registrars'
const ok = (data: unknown) => Response.json({ code: 100, data })
const hints = (registrar: string, registrarIanaId = '', registrarUrl = '') => ({ registrar, registrarIanaId, registrarUrl })

// No live service or wall-clock prices are needed by the test suite.
test('price key is the actual registry suffix, with no last-label or private-suffix guess', () => {
  for (const [domain, suffix] of [
    ['foo.EXAMPLE.co.uk', 'co.uk'], ['x.example.edu.kg', 'edu.kg'], ['example.中国', 'xn--fiqs8s'],
    ['x.user.github.io', 'io'], ['a.b.new-unknown-suffix', null], ['192.0.2.1', null],
  ]) assert.equal(parsePricingInput({ domain }).suffix, suffix)
  for (const domain of ['co.uk', '.com', 'https://user@example.com', 'bad..example.com']) {
    assert.throws(() => parsePricingInput({ domain }))
  }
  assert.throws(() => parsePricingInput({ ...base, registrar: ['Namecheap', 'Cloudflare'] }))
})

test('legal names, verified IDs and exact directory names agree; affiliates and contradictions never match', () => {
  const rows = [cf, nc, ali]
  assert.equal(matchRegistrar(rows, hints('cloudflare, INC.', '1910', 'http://cloudflare.com/')), cf)
  assert.equal(matchRegistrar(rows, hints('', '1068')), nc)
  assert.equal(matchRegistrar(rows, hints('NAMECHEAP INC', '1068', 'https://www.namecheap.com/')), nc)
  assert.equal(matchRegistrar(rows, hints('NAMECHEAP INC', '1068', 'https://rdap.unrelated.test/entity/1068')), null)
  assert.equal(matchRegistrar(rows, hints('阿里云计算有限公司（万网）')), ali)
  assert.equal(matchRegistrar(rows, hints('阿里云')), ali)
  assert.equal(matchRegistrar(rows, hints('Alibaba Cloud Computing (Beijing) Co., Ltd.', '420', 'http://www.net.cn')), ali)
  for (const h of [hints('Some Cloudflare Reseller'), hints('Ali'), hints('Alibaba Cloud'),
    hints('DomainName.com, Inc.', '450', nc.url), hints('Unknown Registrar', '', cf.url), hints('', '', cf.url),
    hints('NameCheap, Inc.', '1910'), hints('NameCheap, Inc.', '450'), hints('Cloudflare, Inc.', '', nc.url),
    hints('Cloudflare', '', 'https://cloudflare.com.fake.test/'), hints('Cloudflare', '', 'https://evil.test@cloudflare.com/')]) {
    assert.equal(matchRegistrar(rows, h), null, JSON.stringify(h))
  }
  assert.equal(matchRegistrar([{ ...cf, active: false }], hints('Cloudflare')), null)
  assert.equal(matchRegistrar([cf, { ...cf, key: 'second', active: false }], hints('Cloudflare')), null)
  assert.equal(matchRegistrar([cf, { ...cf, name: 'different' }], hints('Cloudflare')), null)
  assert.throws(() => readDirectory({ registrars: [{ ...cf, key: 'all' }] }))
  assert.throws(() => readDirectory({ registrars: [{ ...cf, active: 'false' }] }))
})

test('DNSPod RDAP and CNNIC records match Tencent Cloud but a shared endpoint is not an identity', () => {
  const cloud = { key: 'tencent', name: '腾讯云', url: 'https://cloud.tencent.com/', active: true }
  const rows = [cloud, cf]
  const rdap = 'https://rdap.dnspod.com'
  assert.equal(matchRegistrar(rows, hints('DNSPod, Inc.', '1697', rdap)), cloud)
  assert.equal(matchRegistrar(rows, hints('烟台帝思普网络科技有限公司')), cloud)
  assert.equal(matchRegistrar(rows, hints('', '1697', 'http://www.dnspod.cn')), cloud)
  for (const other of [hints('', '', rdap), hints('DNSPod, Inc.', '3755', rdap),
    hints('', '3793', 'https://rdap.dnspod.cn/'), hints('Cloudflare', '1697'),
    hints('DNSPod, Inc.', '1697', 'https://rdap.dnspod.com.example.test')]) {
    assert.equal(matchRegistrar(rows, other), null)
  }
})

test('single standard quote keeps original currency, zero, missing categories and source time', () => {
  assert.deepEqual(readQuote(point, nc, 'co.uk'), {
    registrarCode: 'namecheap', registrarName: 'namecheap', suffix: 'co.uk', currency: 'USD',
    register: 6.98, renew: null, transfer: 0, updatedAt: '2026-11-30T21:37:18+08:00',
    sourceUrl: 'https://www.nazhumi.com/api/v1?registrar=namecheap&domain=co.uk',
  })
  for (const price of [{}, { currency: 'usd', register: 'n/a', renew: '', transfer: null },
    { ...row, currency: '' }, { ...row, currency: 'zzz' }, { currency: 'usd', register: '7', renew: true, transfer: -1 }]) {
    assert.equal(readQuote({ ...point, price }, nc, 'co.uk'), null)
  }
  for (const mismatch of [{ registrar: 'other' }, { registrarname: 'other' }, { domain: 'uk' }, { price: [row, row] }]) {
    assert.throws(() => readQuote({ ...point, ...mismatch }, nc, 'co.uk'))
  }
  assert.equal(readQuote({ ...point, domain: '中国', price: { currency: 'cny', renew: 99 } }, nc, 'xn--fiqs8s')?.currency, 'CNY')
})

test('only fixed upstream endpoints see registrar code and suffix; positive and empty records share bounded TTL', async () => {
  const urls: string[] = []
  let now = 1000, missing = false, active = true
  const lookup = createPricingClient(async (url, options) => {
    urls.push(String(url))
    assert.equal(options?.redirect, 'error')
    assert.equal(options?.body, undefined)
    assert.deepEqual(options?.headers, { Accept: 'application/json' })
    return String(url) === directory ? ok({ registrars: [{ ...nc, active }] }) : ok({ ...point, price: missing ? {} : row })
  }, () => now)
  assert.equal(await lookup(parsePricingInput({ domain: 'x.y.unlisted-unknown', registrar: 'Namecheap' })), null)
  assert.equal(await lookup(parsePricingInput({ domain: 'real.com', registrarUrl: nc.url })), null)
  assert.deepEqual(urls, [])
  assert.equal((await lookup(input))?.register, 6.98)
  assert.equal((await lookup(parsePricingInput({ ...base, domain: 'different.co.uk' })))?.register, 6.98)
  assert.equal(await lookup(parsePricingInput({ ...base, registrar: 'Unknown' })), null)
  assert.deepEqual(urls, [directory, quoteUrl('namecheap', 'co.uk')])
  missing = true; now += 300_001
  assert.equal(await lookup(input), null)
  missing = false
  assert.equal(await lookup(input), null)
  assert.equal(urls.length, 3)
  now += 300_001
  assert.equal((await lookup(input))?.register, 6.98)
  active = false; now += 3_600_001
  assert.equal(await lookup(input), null)
  assert.equal(urls.length, 5)
  assert.equal(urls.at(-1), directory)
})

test('business errors, wrong records, invalid JSON, oversized responses and HTTP failures are not cached', async () => {
  const badResponses = [Response.json({ code: 201, data: point }), ok({ ...point, domain: 'uk' }),
    new Response('{'), new Response('x'.repeat(128 * 1024 + 1)), new Response(null, { status: 503 })]
  let reads = 0
  const lookup = createPricingClient(async url => String(url) === directory ? ok({ registrars: [nc] }) :
    (reads++, badResponses.shift() || ok(point)))
  for (let i = 0; i < 5; i++) await assert.rejects(lookup(input))
  assert.equal((await lookup(input))?.currency, 'USD')
  assert.equal(reads, 6)
})

test('a stalled response body is aborted, not just a slow connection', async () => {
  let aborts = 0
  const lookup = createPricingClient(async (_url, options) => new Response(new ReadableStream({
    start(controller) { options?.signal?.addEventListener('abort', () => { aborts++; controller.error(new Error('aborted')) }) },
  })), Date.now, 25)
  await assert.rejects(lookup(input), /aborted/)
  assert.equal(aborts, 1)
})

test('POST rejects bad inputs locally and isolates price outages from normal unmatched results', async t => {
  const calls: string[] = []
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    calls.push(String(url))
    return url === directory ? ok({ registrars: [nc] }) : new Response(null, { status: 503 })
  })
  const post = (body: string) => POST(new Request('http://localhost/api/pricing', { method: 'POST', body }))
  for (const body of ['{', 'null', 'true', 'x'.repeat(8193), JSON.stringify({ ...base, registrarIanaId: [] })]) {
    const r = await post(body)
    assert.equal(r.status, 400)
    assert.equal((await r.json()).quote, null)
  }
  assert.equal(calls.length, 0)
  const miss = await post(JSON.stringify({ domain: 'example.com', registrar: 'NameCheap Partners' }))
  assert.equal(miss.status, 200)
  assert.deepEqual(await miss.json(), { quote: null })
  const fail = await post(JSON.stringify(base))
  assert.equal(fail.status, 502)
  assert.equal((await fail.json()).quote, null)
  assert.deepEqual(calls, [directory, quoteUrl('namecheap', 'co.uk')])
})
