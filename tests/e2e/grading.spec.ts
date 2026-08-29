import { test, expect } from '@playwright/test'
import { ADMIN, TEACHER, STUDENT } from './helpers'

async function apiLogin(page: import('@playwright/test').Page, email: string, password: string) {
  const resp = await page.request.post('/api/auth/login', { data: { email, password } })
  expect(resp.ok()).toBeTruthy()
}

test.describe('grading workflow', () => {
  test('teacher enters grades, admin finalizes, and student sees the released grade', async ({ page }) => {
    // Teacher: create a grade sheet, enter scores, and submit
    await apiLogin(page, TEACHER.email, TEACHER.password)
    const sheets = await page.request.get('/api/grading/sheets').then((r) => r.json())
    // If no sheet yet, create one via API
    let sheetId: string | null = null
    if (sheets.length > 0 && sheets[0]!.id) {
      sheetId = sheets[0]!.id
    } else {
      // Get the teacher's assignment and the first grading period
      const assignments = await page.request.get('/api/academic/teacher-assignments').then((r) => r.json())
      const periods = await page.request.get('/api/academic/grading-periods').then((r) => r.json())
      const assignment = assignments.find((a: { isActive: boolean }) => a.isActive)
      const period = periods.find((p: { isCurrent: boolean }) => p.isCurrent) ?? periods[0]
      if (assignment && period) {
        const created = await page.request.post('/api/grading/sheets', {
          data: { assignmentId: assignment.id, gradingPeriodId: period.id },
        }).then((r) => r.json())
        sheetId = created?.id ?? null
      }
    }
    expect(sheetId).toBeTruthy()

    // Get the sheet detail to find the enrollment entry(s)
    const sheet = await page.request.get(`/api/grading/sheets/${sheetId}`).then((r) => r.json())
    expect(sheet.entries.length).toBeGreaterThanOrEqual(1)
    const components = sheet.components
    const scores: Record<string, number> = {}
    for (const c of components) scores[c.id] = 85
    // Enter grades
    const entries = sheet.entries.map((e: { enrollmentId: string }) => ({
      enrollmentId: e.enrollmentId,
      scores,
    }))
    await page.request.put(`/api/grading/sheets/${sheetId}/entries`, { data: { entries } })

    // Teacher submits
    await page.request.post(`/api/grading/sheets/${sheetId}/transition`, { data: { toStatus: 'submitted' } })

    // Admin: finalize (release)
    const adminPage = await page.context().newPage()
    await apiLogin(adminPage, ADMIN.email, ADMIN.password)
    await adminPage.request.post(`/api/grading/sheets/${sheetId}/transition`, { data: { toStatus: 'finalized' } })

    // Student: view released grades
    const studentPage = await page.context().newPage()
    await apiLogin(studentPage, STUDENT.email, STUDENT.password)
    await studentPage.goto('/dashboard/grades', { waitUntil: 'networkidle' })
    await expect(studentPage.getByText('Mathematics 7').first()).toBeVisible({ timeout: 10000 })
    await expect(studentPage.getByText('85').first()).toBeVisible()

    await adminPage.close()
    await studentPage.close()
  })
})