import { expect, test } from '@playwright/test'

test('a new property shows its results and is still there after a reload', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Add property' }).first().click()
  await expect(page).toHaveURL(/\/properties\/.+/)

  await page.getByLabel('Name', { exact: true }).fill('Smoke test flat')
  await page.getByLabel('Asking price', { exact: true }).fill('1 000 000')
  await page.getByRole('textbox', { name: 'Rent per month' }).fill('10 000')
  await expect(page.getByRole('heading', { name: 'Year by year' })).toBeVisible()

  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Smoke test flat')
  await expect(page.getByLabel('Asking price', { exact: true })).toHaveValue('1\u00a0000\u00a0000')
  await expect(page.getByRole('heading', { name: 'Year by year' })).toBeVisible()
})
