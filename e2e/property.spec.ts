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

test('ruling out the body corporate checks can be undone after a reload', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Add property' }).first().click()
  await page.getByText('Body corporate / HOA').click()
  const arrears = page.getByRole('combobox', { name: 'Levy arrears', exact: true })
  await arrears.selectOption('Concern')

  const option = page.getByLabel('No body corporate or HOA')
  await option.check()
  await expect(arrears).toHaveValue('notApplicable')
  await expect(arrears).toBeDisabled()

  await page.reload()
  await expect(option).toBeChecked()
  await option.uncheck()
  await page.getByText('Body corporate / HOA').click()
  await expect(arrears).toHaveValue('concern')
})

test('three comparable sales give a median that is still there after a reload', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Add property' }).first().click()
  await page.getByLabel('Asking price', { exact: true }).fill('1 000 000')
  await page.getByRole('textbox', { name: 'Rent per month' }).fill('10 000')
  await page.getByLabel('Floor size', { exact: true }).fill('50')
  await expect(page.getByText('Based on the asking price')).toBeVisible()

  for (const [index, price] of ['800 000', '900 000', '1 100 000'].entries()) {
    await page.getByRole('button', { name: 'Add sale' }).click()
    const sale = page.getByRole('group', { name: `Sale ${index + 1}`, exact: true })
    await sale.getByLabel('Sale price').fill(price)
    await sale.getByLabel('Size').fill('50')
    await sale.getByLabel('Date sold').fill('2026-01-15')
  }
  await page.getByLabel('Use the median as the market value').check()
  await expect(page.getByText('Based on comparable sales')).toBeVisible()

  await page.reload()
  await expect(page.getByText('Median: R18\u00a0000 per m²')).toBeVisible()
  await expect(page.getByText('Based on comparable sales')).toBeVisible()
})
