import { test, expect } from '@playwright/test'
import { mockWhoisApi, whoisResponse } from './fixtures/whois'

test.beforeEach(async ({ page }) => { await mockWhoisApi(page) })

test('pricing uses the canonical domain and registrar, retains currency and distinguishes missing prices', async ({ page }, testInfo) => {
  const payloads: unknown[] = []
  await page.route('**/api/pricing', route => {
    payloads.push(route.request().postDataJSON())
    return route.fulfill({ json: { quote: { registrarName: 'Example Registrar', registrarCode: 'example', suffix: 'co.uk', register: null, renew: 11.35, transfer: 5, currency: 'USD', updatedAt: '2026-01-02T10:00:00+08:00', sourceUrl: 'https://www.nazhumi.com/' } } })
  })
  await page.goto('/www.example.co.uk')
  const pricing = page.getByRole('region', { name: '注册商参考价' })
  await expect(pricing).toContainText('Example Registrar 的 .co.uk 标准报价')
  await expect(pricing).toContainText(/续费USD\s*11\.35/)
  await expect(pricing).toContainText('注册暂无报价')
  await expect(pricing).toContainText(/转入USD\s*5/)
  expect(payloads).toEqual([{ domain: 'example.co.uk', registrar: 'Example Registrar' }])
  await page.screenshot({ path: testInfo.outputPath('matched-quote.png'), animations: 'disabled' })
  await page.getByRole('textbox').fill('AS15169')
  await page.getByRole('button', { name: '开始查询' }).click()
  await expect(page.getByRole('heading', { name: 'AS15169', exact: true })).toBeVisible()
  await expect(pricing).toHaveCount(0)
  expect(payloads).toHaveLength(1)
})

test('pricing errors leave the WHOIS visible and retry does not refetch WHOIS', async ({ page }) => {
  let requests = 0, whois = 0
  page.on('request', req => { if (req.url().endsWith('/api/whois')) whois++ })
  await page.route('**/api/pricing', route => ++requests === 1 ? route.fulfill({ status: 502, json: {} }) : route.fulfill({ json: { quote: null } }))
  await page.goto('/example.com')
  await expect(page.getByRole('heading', { name: 'example.com', exact: true })).toBeVisible()
  await page.getByRole('button', { name: '重试报价' }).click()
  await expect(page.getByText('未找到与当前注册商和域名后缀同时匹配的报价。')).toBeVisible()
  expect(whois).toBe(1)
  expect(requests).toBe(2)
})

test('conflicting registrar names do not trigger pricing', async ({ page }) => {
  const requests: string[] = []
  page.on('request', req => { if (req.url().endsWith('/api/pricing')) requests.push(req.url()) })
  await page.route('**/api/whois', route => {
    const result = whoisResponse('example.com')
    Object.assign(result.data.parsed, { registrar: ['Example A', 'Example B'] })
    return route.fulfill({ json: result })
  })
  await page.goto('/example.com')
  await expect(page.getByText('注册记录未能确定唯一注册商，无法匹配报价。')).toBeVisible()
  expect(requests).toEqual([])
})
