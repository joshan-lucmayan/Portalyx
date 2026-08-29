import { test, expect } from '@playwright/test'
import { ADMIN, STUDENT, login, gotoDashboard } from './helpers'

test.describe('authentication flows', () => {
  test('admin can sign in and access the dashboard', async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password)
    await gotoDashboard(page)
    await expect(page.getByText(/Welcome/)).toBeVisible()
  })

  test('guest is redirected away from protected pages', async ({ page }) => {
    await page.goto('/dashboard/admin/users')
    await page.waitForURL(/\/login/)
    await expect(page).toHaveURL(/\/login/)
  })

  test('a new student can register and reach the success page', async ({ page }) => {
    await page.goto('/register')
    // Wait for client-side hydration: grade levels are fetched in onMounted.
    const gradeSelect = page.getByRole('combobox', { name: /Intended grade level/ })
    await expect(gradeSelect).toBeVisible()
    await expect(gradeSelect.locator('option')).toHaveCount(14)
    const email = `e2e-${Date.now()}@test.dev`
    await page.getByLabel('First name').fill('E2E')
    await page.getByLabel('Last name').fill('Student')
    await page.getByLabel('Email').fill(email)
    await page.getByRole('textbox', { name: /^Password/ }).fill('E2ePassword-123')
    await page.getByRole('textbox', { name: /^Confirm password/ }).fill('E2ePassword-123')
    await page.getByText('I confirm the information above').click()
    await page.getByRole('button', { name: 'Create account' }).click()
    await page.waitForURL('**/register-success')
    await expect(page.getByText('Account created')).toBeVisible()
  })

  test('student can sign in and view the dashboard', async ({ page }) => {
    await login(page, STUDENT.email, STUDENT.password)
    await gotoDashboard(page)
    await expect(page.getByText(/Welcome, Sara/)).toBeVisible()
  })
})
