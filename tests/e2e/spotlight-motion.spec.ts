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
    else expect(steps.slice(0, 4)).toEqual(['0s', '0.05s', '0.1s', '0.15s'].map(delay => ['home-arrive', '0.42s', delay]))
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
