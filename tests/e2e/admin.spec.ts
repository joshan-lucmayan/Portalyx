import { test, expect } from '@playwright/test'
import { ADMIN } from './helpers'

test.describe('admin workflows', () => {
  async function apiLogin(page: import('@playwright/test').Page) {
    const resp = await page.request.post('/api/auth/login', {
      data: { email: ADMIN.email, password: ADMIN.password },
    })
    expect(resp.ok()).toBeTruthy()
  }

  test('can view the announcements page and see existing ones', async ({ page }) => {
    await apiLogin(page)
    await page.goto('/dashboard/admin/announcements', { waitUntil: 'networkidle' })
    await expect(page.locator('h1').first()).toContainText('Announcement management', { timeout: 10000 })
  })

  test('can view grade components page', async ({ page }) => {
    await apiLogin(page)
    await page.goto('/dashboard/admin/academic/grading-components', { waitUntil: 'networkidle' })
    await expect(page.locator('h1').first()).toContainText('Grading components', { timeout: 10000 })
  })

  test('can view users and see enrolled students', async ({ page }) => {
    await apiLogin(page)
    await page.goto('/dashboard/admin/users', { waitUntil: 'networkidle' })
    await expect(page.getByText('student@portalyx.test')).toBeVisible({ timeout: 10000 })
  })

  test('can view the audit log and see login events', async ({ page }) => {
    await apiLogin(page)
    await page.goto('/dashboard/admin/audit-logs', { waitUntil: 'networkidle' })
    await expect(page.getByText('user.login').first()).toBeVisible({ timeout: 10000 })
  })
})