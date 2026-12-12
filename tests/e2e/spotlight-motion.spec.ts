import { expect, test, type Page, type Route } from '@playwright/test'
import { mockWhoisApi, whoisResponse } from './fixtures/whois'

// 提交布局的同一轮里检查真实动画，并采样位置，不依赖机器的帧率。
async function traceSearch(page: Page, action: 'submit' | 'back' | 'brand') {
  return page.evaluate(action => {
    const shell = document.querySelector('.lookup-shell')!
    const bar = shell.querySelector<HTMLElement>('.shared-search')!
    const field = bar.querySelector('input')!
    const top = () => bar.getBoundingClientRect().top
    const frames = [top()]
    const targetCompact = action === 'submit'
    const result = new Promise<{ frames: number[]; animated: boolean; sameField: boolean }>(resolve => {
      const observer = new MutationObserver(() => {
        if (shell.classList.contains('lookup-shell-compact') !== targetCompact) return
        observer.disconnect()
        const travel = bar.getAnimations().find(animation => animation.effect instanceof KeyframeEffect &&
          animation.effect.getKeyframes().some(frame => typeof frame.transform === 'string'))
        if (travel) {
          const duration = Number(travel.effect!.getTiming().duration)
          travel.pause()
          for (const fraction of [0.15, 0.3, 0.55]) {
            travel.currentTime = duration * fraction
            frames.push(top())
          }
          travel.finish()
        }
        frames.push(top())
        resolve({ frames, animated: Boolean(travel), sameField: field === document.querySelector('#whois-query') })
      })
      observer.observe(shell, { attributes: true, attributeFilter: ['class'] })
    })
    if (action === 'submit') bar.querySelector('form')!.requestSubmit()
    else if (action === 'back') history.back()
    else document.querySelector<HTMLAnchorElement>('[aria-label="Whale Whois 首页"]')!.click()
    return result
  }, action)
}

function hasTravel(frames: number[], reduced: boolean) {
  const first = frames[0], last = frames.at(-1)!
  expect(Math.abs(last - first)).toBeGreaterThan(80)
  const intermediate = frames.filter(y => y > Math.min(first, last) + 2 && y < Math.max(first, last) - 2)
  if (reduced) expect(intermediate).toHaveLength(0)
  else expect(intermediate.length, '共享输入框有多个连续中间位置').toBeGreaterThan(1)
}

test('示例开关不提交查询或覆盖输入，减弱动态时直接显示卡片', async ({ page }) => {
  await mockWhoisApi(page)
  const requests: string[] = []
  page.on('request', request => { if (request.url().includes('/api/')) requests.push(request.url()) })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  const input = page.getByRole('textbox', { name: '域名、IP 或 ASN' })
  await input.fill('example.com')
  const toggle = page.getByRole('switch', { name: 'IPv6 示例' })
  await expect(toggle).toBeChecked()
  await expect(page.locator('.price-stroke')).toHaveCSS('animation-duration', '2s')
  await expect(page.locator('.dial-arc')).toHaveCSS('animation-duration', '1.2s')
  await expect(toggle.locator('[data-slot="switch-thumb"]')).toHaveCSS('transition-duration', '0.25s')
  const shimmer = () => page.locator('.query-submit').evaluate(node => {
    const css = getComputedStyle(node, '::before')
    return [css.animationName, css.animationDuration, css.animationIterationCount]
  })
  expect(await shimmer()).toEqual(['shimmer', '2.6s', '1'])
  await toggle.click()
  await expect(toggle).not.toBeChecked()
  await expect(page.locator('.network-example')).toContainText('8.8.8.8')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await toggle.press('Space')
  await expect(page.locator('.network-example')).toContainText('2001:4860:4860::8888')
  await expect(page.locator('.price-stroke')).toHaveCSS('animation-name', 'none')
  await expect(page.locator('.dial-arc')).toHaveCSS('animation-name', 'none')
  await expect(toggle.locator('[data-slot="switch-thumb"]')).toHaveCSS('transition-duration', '0s')
  expect((await shimmer())[0]).toBe('none')
  await expect(input).toHaveValue('example.com')
  expect(requests).toEqual([])
})

for (const reduced of [false, true]) {
  test(`共享搜索框双向过渡与骨架退场（${reduced ? '减弱' : '正常'}动态）`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' })
    await mockWhoisApi(page)
    let pending: Route | undefined
    await page.route('**/api/whois', route => { pending = route })
    await page.goto('/')
    const field = page.getByRole('textbox', { name: '域名、IP 或 ASN' })
    await field.fill('AS15169')
    const steps = await page.locator('[data-entrance] .home-step').evaluateAll(nodes => nodes.map(node => {
      const css = getComputedStyle(node)
      return [css.animationName, css.animationDuration, css.animationDelay]
    }))
    if (reduced) expect(steps.every(([name]) => name === 'none')).toBe(true)
    else expect(steps).toEqual(['0s', '0.12s', '0.22s', '0.32s', '0.42s', '0.51s', '0.6s', '0.68s'].map(delay => ['home-arrive', '0.8s', delay]))
    const forward = await traceSearch(page, 'submit')
    expect(forward.sameField).toBe(true)
    hasTravel(forward.frames, reduced)
    await expect(page.getByRole('status')).toHaveText('正在查询 AS15169')
    await expect(page.getByRole('heading', { name: 'AS15169' })).toHaveCount(0)
    const beam = page.locator('.border-beam')
    await expect(beam).toHaveAttribute('aria-hidden', 'true')
    if (reduced) await expect(beam).toHaveCSS('display', 'none')
    else {
      await expect(beam).toHaveCSS('pointer-events', 'none')
      await expect(beam.locator('span')).toHaveCSS('animation-name', 'border-orbit')
      await expect(beam.locator('span')).toHaveCSS('animation-iteration-count', '1')
    }
    await expect(page.locator('.query-skeleton')).toBeVisible()
    await pending!.fulfill({ json: whoisResponse('AS15169') })
    await expect(page.getByRole('heading', { name: 'AS15169', exact: true })).toBeVisible()
    await expect(page.locator('.query-skeleton')).toHaveCount(0)
    const reverse = await traceSearch(page, reduced ? 'brand' : 'back')
    expect(reverse.sameField).toBe(true)
    hasTravel(reverse.frames, reduced)
    await expect(field).toHaveValue('')
    await expect(page.getByRole('heading', { name: 'Whois 查询' })).toBeVisible()
  })
}
