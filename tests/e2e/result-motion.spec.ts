import { expect, test, type Locator, type Page } from '@playwright/test'
import { mockWhoisApi, whoisResponse } from './fixtures/whois'

test.beforeEach(async ({ page }) => { await mockWhoisApi(page) })

async function expectSequence(page: Page, titles: string[]) {
  const steps = page.locator('.result-flow .result-enter')
  await expect(steps).toHaveCount(titles.length)
  const sequence = await steps.evaluateAll(nodes => nodes.map(node => {
    const title = node.querySelector('h1, h2, [data-slot="card-title"], button[aria-controls]')
    const style = getComputedStyle(node)
    return [title?.textContent?.trim(), style.animationName, Math.round(parseFloat(style.animationDelay) * 1000)]
  }))
  expect(sequence).toEqual(titles.map((title, index) => [title, 'result-enter', index * 50]))
}

test('结果按实际存在的分组每隔 50ms 入场，缺组不留空档', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/example.com')
  await expectSequence(page, ['example.com', '注册商参考价', '域名信息', '关键日期', '注册人', '技术联系', '全部查询字段', '原始查询数据'])

  const fixture = whoisResponse('AS15169')
  await page.route('**/api/whois', route => route.fulfill({ json: {
    ...fixture, data: { ...fixture.data, parsed: {}, raw: 'AS15169' },
  } }))
  await page.goto('/AS15169')
  await expectSequence(page, ['AS15169', 'ASN 信息', '原始查询数据'])
})

test('四个详情操作都有按压反馈，减少动态效果时不缩放、不延迟入场', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/AS15169')
  const actions = page.getByRole('group', { name: '查询结果操作' })
  async function hold(name: string, transform: string) {
    const button = actions.getByRole('button', { name, exact: true })
    await button.hover()
    await page.mouse.down()
    try {
      await expect(button).toHaveCSS('transform', transform)
    } finally {
      // Release outside the button: this test must not start an export.
      await page.mouse.move(0, 0)
      await page.mouse.up()
    }
  }
  for (const name of ['导出图片', 'JSON', 'CSV', '复制']) await hold(name, 'matrix(0.97, 0, 0, 0.97, 0, 0)')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const lastStep = page.locator('.result-enter').last()
  await expect(lastStep).toHaveCSS('animation-name', 'none')
  await expect(lastStep).toHaveCSS('animation-delay', '0s')
  await hold('复制', 'none')
})

test('整份与逐行 DNS 复制等待写入结果，成功反馈独立且持续 1.5 秒', async ({ page }) => {
  const [ns1, ns2] = ['ns1.example.test', 'ns2.example.test']
  const fixture = whoisResponse('example.com')
  const parsed = { ...fixture.data.parsed, name_server: [ns1, ns2] }
  const raw = JSON.stringify(parsed, null, 2)
  await page.route('**/api/whois', route => route.fulfill({ json: { ...fixture, data: { ...fixture.data, parsed, raw } } }))
  // Hold each write until the test explicitly acknowledges or rejects it.
  const writes: string[] = []
  let finishWrite!: (success: boolean) => void
  await page.exposeFunction('writeClipboard', (text: string) => new Promise<void>((resolve, reject) => {
    writes.push(text)
    finishWrite = success => success ? resolve() : reject(new Error('Clipboard denied'))
  }))
  await page.clock.install({ time: new Date('2026-06-01T12:00:00Z') })
  await page.goto('/example.com')
  await expect(page.getByRole('heading', { name: 'example.com' })).toBeVisible()
  await page.evaluate(() => {
    const { writeClipboard } = window as unknown as { writeClipboard: (text: string) => Promise<void> }
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: writeClipboard }, configurable: true })
  })
  await page.clock.pauseAt(new Date('2026-06-01T12:05:00Z'))
  const first = page.getByRole('button', { name: `复制 DNS 服务器 ${ns1}` })
  const second = page.getByRole('button', { name: `复制 DNS 服务器 ${ns2}` })
  const whole = page.getByTitle('复制原始查询数据', { exact: true })
  const check = (button: Locator) => button.locator('.lucide-check')
  async function write(button: Locator, value: string, success: boolean) {
    const index = writes.length
    await button.click()
    await expect.poll(() => writes.slice(index)).toEqual([value])
    await expect(check(button)).toHaveCSS('opacity', '0')
    finishWrite(success)
  }

  await write(first, ns1, true)
  await expect(check(first)).toHaveCSS('opacity', '1')
  await write(second, ns2, false)
  await expect(page.getByRole('status').filter({ hasText: '复制失败' })).toBeVisible()
  await expect(check(second)).toHaveCSS('opacity', '0')
  await page.clock.fastForward(1499)
  await expect(check(first)).toHaveCSS('opacity', '1')
  await page.clock.fastForward(1)
  await expect(check(first)).toHaveCSS('opacity', '0')

  await write(whole, raw, false)
  await expect(whole).toHaveAccessibleName('复制失败，请重试')
  await expect(check(whole)).toHaveCSS('opacity', '0')
  await write(whole, raw, true)
  await expect(whole).toHaveAccessibleName('已复制')
  await expect(check(whole)).toHaveCSS('opacity', '1')
  await page.clock.fastForward(1500)
  await expect(whole).toHaveAccessibleName('复制')
  await expect(check(whole)).toHaveCSS('opacity', '0')
})

test('折叠可中途反向，闭合时立即退出读屏与键盘导航', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/AS15169')
  const trigger = page.getByRole('button', { name: '原始查询数据', exact: true })
  const panel = page.locator(`[id=${JSON.stringify(await trigger.getAttribute('aria-controls'))}]`)
  const raw = panel.locator('[tabindex="0"]')
  const accessibleRaw = page.getByRole('region', { name: '原始查询数据内容' })
  await expect(panel).toHaveCSS('grid-template-rows', '0px')
  await trigger.press('Enter')
  await expect(trigger.locator('[data-disclosure-chevron]')).toHaveCSS('rotate', '180deg')
  await expect(accessibleRaw).toBeVisible()
  await trigger.press('Tab')
  await expect(raw).toBeFocused()

  // Reverse a partially closed transition without depending on wall-clock sleeps.
  await trigger.evaluate(async button => {
    if (!(button instanceof HTMLButtonElement)) throw new Error('面板触发器不是按钮')
    button.click()
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
    const panel = document.getElementById(button.getAttribute('aria-controls')!)!
    const closing = panel.getAnimations().find(a => a instanceof CSSTransition && a.transitionProperty === 'grid-template-rows')
    if (!closing) throw new Error('未开始网格收起过渡')
    closing.pause()
    closing.currentTime = Number(closing.effect!.getComputedTiming().duration) / 2
    const halfway = panel.getBoundingClientRect().height
    if (!(halfway > 0 && halfway < panel.firstElementChild!.scrollHeight)) throw new Error('面板未经过中间高度')
    button.click()
  })
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  await expect(accessibleRaw).toBeVisible()
  await trigger.press('Space')
  await expect(panel).toHaveJSProperty('inert', true)
  await expect(accessibleRaw).toHaveCount(0)
  await raw.evaluate(node => node.focus())
  await expect(trigger).toBeFocused()
  await trigger.press('Tab')
  await expect(raw).not.toBeFocused()
  await expect(panel).toBeHidden()
})
