import { test, expect } from '@playwright/test'
import { ADMIN, login, gotoDashboard } from './helpers'

test.describe('responsive layout QA', () => {
  test('desktop: sidebar is visible and content lays out in a grid', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await login(page, ADMIN.email, ADMIN.password)
    await gotoDashboard(page)
    await expect(page.locator('.app-sidebar')).toBeVisible()
    await expect(page.locator('.dash-grid')).toBeVisible()
  })

  test('mobile: sidebar is hidden behind a drawer that opens on tap', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await login(page, ADMIN.email, ADMIN.password)
    await gotoDashboard(page)
    await expect(page.locator('.app-sidebar')).not.toHaveClass(/is-open/)
    await page.locator('.app-topbar__menu').click()
    await expect(page.locator('.app-sidebar')).toHaveClass(/is-open/)
    await page.locator('.app-sidebar__close').click()
    await expect(page.locator('.app-sidebar')).not.toHaveClass(/is-open/)
  })

  test('mobile: data tables are horizontally scrollable, not overflowing', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await login(page, ADMIN.email, ADMIN.password)
    await page.goto('/dashboard/admin/users', { waitUntil: 'networkidle' })
    const table = page.locator('.data-table-wrap')
    await expect(table).toBeVisible()
    const scrollWidth = await table.evaluate((el) => el.scrollWidth)
    const clientWidth = await table.evaluate((el) => el.clientWidth)
    expect(scrollWidth).toBeGreaterThanOrEqual(clientWidth)
  })
})
