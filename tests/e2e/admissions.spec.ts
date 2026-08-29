import { test, expect } from '@playwright/test'
import { REGISTRAR, STUDENT } from './helpers'

async function apiLogin(page: import('@playwright/test').Page, email: string, password: string) {
  const resp = await page.request.post('/api/auth/login', {
    data: { email, password },
  })
  expect(resp.ok()).toBeTruthy()
}

test.describe('admissions workflow', () => {
  test('registrar can view the pending application list and review page', async ({ page }) => {
    await apiLogin(page, REGISTRAR.email, REGISTRAR.password)
    await page.goto('/dashboard/admin/registrations', { waitUntil: 'networkidle' })
    await expect(page.getByText('Ana Applicant')).toBeVisible({ timeout: 10000 })
    await page.getByText('Ana Applicant').first().click()
    await page.waitForURL('**/registrations/**')
    await expect(page.locator('h1').first()).toContainText('Ana Applicant', { timeout: 10000 })
    await expect(page.getByRole('button', { name: 'Approve' })).toBeVisible()
  })

  test('student can view their enrollment status', async ({ page }) => {
    await apiLogin(page, STUDENT.email, STUDENT.password)
    await page.goto('/dashboard/enroll', { waitUntil: 'networkidle' })
    await expect(page.getByRole('heading', { name: 'Enrollment' })).toBeVisible({ timeout: 10000 })
  })
})