import { expect } from '@playwright/test'

export const ADMIN = { email: 'admin@portalyx.test', password: 'Portalyx!Admin2026' }
export const REGISTRAR = { email: 'registrar@portalyx.test', password: 'Portalyx!Registrar2026' }
export const TEACHER = { email: 'teacher@portalyx.test', password: 'Portalyx!Teacher2026' }
export const STUDENT = { email: 'student@portalyx.test', password: 'Portalyx!Student2026' }

/** Authenticate by calling the login API directly (avoids SPA-navigation flakiness). */
export async function login(page: import('@playwright/test').Page, email: string, password: string) {
  const resp = await page.request.post('/api/auth/login', {
    data: { email, password },
  })
  expect(resp.ok()).toBeTruthy()
}

/** Full-page-load the protected dashboard after login. */
export async function gotoDashboard(page: import('@playwright/test').Page) {
  await page.goto('/dashboard', { waitUntil: 'networkidle' })
  await expect(page).toHaveURL(/\/dashboard$/)
}
