import { expect, test, type Locator } from '@playwright/test'

// 先装观察器再发送真实输入，在 React 提交后取样，不靠 sleep 猜 280ms 的窗口。
function observeClose(dialog: Locator) {
  return dialog.evaluateHandle(el => ({
    state: new Promise<{ modal: boolean; locked: boolean; focusOnOpener: boolean }>(resolve => {
      const observer = new MutationObserver(() => {
        if (!el.hasAttribute('data-closing')) return
        observer.disconnect()
        const opener = document.querySelector<HTMLButtonElement>('[aria-controls="history-panel"]')!
        const modal = el.matches(':modal')
        if (modal) opener.focus() // 原生模态仍在时，背景元素应无法获得焦点。
        resolve({ modal, locked: document.body.style.overflow === 'hidden', focusOnOpener: document.activeElement === opener })
      })
      observer.observe(el, { attributes: true, attributeFilter: ['data-closing'] })
    }),
  }))
}

const queries = ['first.example', 'middle.example', 'last.example']

test.beforeEach(async ({ page }) => {
  await page.addInitScript(items => {
    localStorage.setItem('whois_history', JSON.stringify(items.map(query => ({
      query, type: 'domain', timestamp: '2026-12-01T10:00:00Z',
    }))))
  }, queries)
  await page.goto('/')
  await page.getByRole('button', { name: '查询历史', exact: true }).click()
})

test.describe('完整动效', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('遮罩退场期间仍是原生模态，之后恢复背景和触发器', async ({ page }) => {
    const dialog = page.locator('dialog#history-panel')
    const trigger = page.getByRole('button', { name: '查询历史', exact: true })
    await expect(dialog.getByRole('button', { name: '关闭历史记录' })).toBeFocused()
    await expect.poll(() => dialog.evaluate(el => Math.round(el.getBoundingClientRect().right - innerWidth))).toBe(0)

    const closing = await observeClose(dialog)
    await page.mouse.click(4, 40)
    expect(await closing.evaluate(result => result.state)).toEqual({ modal: true, locked: true, focusOnOpener: false })
    await closing.dispose()
    await expect(dialog).toBeHidden()
    await expect(trigger).toBeFocused()
    await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden')
  })

  test('中间行原位收起且不可聚焦，连续删除后焦点仍在列表内', async ({ page }) => {
    const dialog = page.getByRole('dialog', { name: '查询历史' })
    const middle = dialog.getByRole('button', { name: '删除 middle.example' })
    const departing = await middle.evaluate((button: HTMLButtonElement) => {
      const row = button.closest('li')!
      return new Promise<{ position: number; inert: boolean; cannotFocus: boolean }>(resolve => {
        const observer = new MutationObserver(() => {
          observer.disconnect()
          button.focus()
          resolve({ position: Array.from(row.parentElement?.children ?? []).indexOf(row), inert: row.inert, cannotFocus: document.activeElement !== button })
        })
        observer.observe(row, { attributes: true, attributeFilter: ['inert'] })
        button.click()
      })
    })
    expect(departing).toEqual({ position: 1, inert: true, cannotFocus: true })
    const last = dialog.getByRole('button', { name: '删除 last.example' })
    await expect(last).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(dialog.getByRole('button', { name: '删除 first.example' })).toBeFocused()
    await expect(dialog.getByRole('listitem')).toHaveCount(1)
    await expect(page).toHaveURL('/')
  })
})

test.describe('减弱动态', () => {
  test.use({ reducedMotion: 'reduce' })

  test('清空后留在抽屉，Escape 同次提交关闭并恢复焦点', async ({ page }) => {
    const dialog = page.getByRole('dialog', { name: '查询历史' })
    const trigger = page.getByRole('button', { name: '查询历史', exact: true })
    await dialog.getByRole('button', { name: '清空历史记录' }).click()
    await expect(dialog.getByText('暂无历史记录')).toBeVisible()
    await expect(dialog.getByRole('listitem')).toHaveCount(0)
    await expect(dialog.getByRole('button', { name: '关闭历史记录' })).toBeFocused()
    const closing = await observeClose(dialog)
    await page.keyboard.press('Escape')
    expect(await closing.evaluate(result => result.state)).toEqual({ modal: false, locked: false, focusOnOpener: true })
    await closing.dispose()
    await expect(trigger).toBeFocused()
    await trigger.click()
    await expect(dialog.getByText('暂无历史记录')).toBeVisible()
  })
})
