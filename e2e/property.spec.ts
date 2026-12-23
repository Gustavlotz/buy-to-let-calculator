import { expect, test, type Page } from '@playwright/test'

const openTab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true }).click()

test('a new property shows its results and is still there after a reload', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Add property' }).first().click()
  await expect(page).toHaveURL(/\/properties\/.+/)

  await page.getByLabel('Name', { exact: true }).fill('Smoke test flat')
  await page.getByLabel('Asking price', { exact: true }).fill('1 000 000')
  await page.getByRole('textbox', { name: 'Rent per month' }).fill('10 000')
  await openTab(page, 'Year by year')
  await expect(page.getByRole('heading', { name: 'Year by year' })).toBeVisible()

  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Smoke test flat')
  await expect(page.getByRole('heading', { name: 'Year by year' })).toBeVisible()
  await openTab(page, 'Property')
  await expect(page.getByLabel('Asking price', { exact: true })).toHaveValue('1\u00a0000\u00a0000')
})

test('ruling out the body corporate checks can be undone after a reload', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Add property' }).first().click()
  await openTab(page, 'Due diligence')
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
  await openTab(page, 'Results')
  await expect(page.getByText('Based on the asking price')).toBeVisible()
  await openTab(page, 'Comparable sales')

  for (const [index, price] of ['800 000', '900 000', '1 100 000'].entries()) {
    await page.getByRole('button', { name: 'Add sale' }).click()
    const sale = page.getByRole('group', { name: `Sale ${index + 1}`, exact: true })
    await sale.getByLabel('Sale price').fill(price)
    await sale.getByLabel('Size').fill('50')
    await sale.getByLabel('Date sold').fill('2026-01-15')
  }
  await page.getByLabel('Use the median as the market value').check()
  await openTab(page, 'Results')
  await expect(page.getByText('Based on comparable sales')).toBeVisible()

  await page.reload()
  await openTab(page, 'Comparable sales')
  await expect(page.getByText('Median: R18\u00a0000 per m²')).toBeVisible()
  await openTab(page, 'Results')
  await expect(page.getByText('Based on comparable sales')).toBeVisible()
})

test('the quick screen gives a result and saves the property', async ({ page }) => {
  await page.goto('/screen')
  await page.getByLabel('Name or address').fill('Screened flat')
  await page.getByLabel('Asking price', { exact: true }).fill('1 000 000')
  await page.getByLabel('Rent per month', { exact: true }).fill('10 000')
  const result = page.getByRole('region', { name: 'Result' })
  await expect(result.getByText('Not counted: levies, rates and taxes.')).toBeVisible()
  await page.getByLabel('Levies per month').fill('1 500')
  await page.getByLabel('Rates and taxes per month').fill('700')
  await expect(result.getByText('Not counted')).toBeHidden()
  await expect(result.getByText('Bad year, in total')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Email agent' })).toHaveAttribute(
    'href',
    /^mailto:\?subject=.*Screened%20flat/,
  )

  await page.getByRole('button', { name: 'Save property' }).click()
  await expect(page).toHaveURL(/\/properties\/.+/)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Screened flat')
})

test('the open tab survives a reload, and the link to the location keeps the focus', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Add property' }).first().click()
  await openTab(page, 'Schools')
  await expect(page).toHaveURL(/tab=schools/)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Schools' })).toBeVisible()

  await page.getByRole('button', { name: 'Go to the location' }).click()
  const property = page.getByRole('tab', { name: 'Property', exact: true })
  await expect(property).toHaveAttribute('aria-selected', 'true')
  await expect(property).toBeFocused()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Schools' })).toBeVisible()
})
