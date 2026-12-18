/*
 * This file is part of the OPSI-WebGUI application.
 * OPSI-WebGUI is the web-based management interface for OPSI.
 * https://opsi.org/en/
 *
 * Copyright (c) UIB GmbH info@uib.de 2026
 * All rights reserved.
 * License: AGPL-3.0
 */

import { test, expect } from '../../fixtures'
import { runUITest } from '../../runner/runUITest'
import { waitForTable } from '../../utils/ui'

/**
 * Component-level specs for the shared AppDataTable.
 * Uses the clients page (large dataset) to exercise multiselect and table settings.
 */
test.describe('DataTable - component', () => {
  test('interactive surfaces use the shared heading hierarchy and persistent filter names', async ({ page }) => {
    await page.goto('/clients', { waitUntil: 'domcontentloaded' })
    await waitForTable(page)

    const tableFilter = page.getByRole('textbox', { name: /^(Filter|Filtre)$/i }).first()
    await expect(tableFilter).toBeVisible()
    await expect(tableFilter).not.toHaveAttribute('placeholder')

    await page.getByTestId('table-settings').click()
    const tableSettings = page.getByRole('dialog').first()
    await expect(tableSettings.locator('h3')).toHaveCSS('font-weight', '700')
    await expect(tableSettings.locator('h3')).toHaveCSS('text-transform', 'none')
    await page.keyboard.press('Escape')

    const clientIdHeader = page.getByRole('columnheader', { name: /^(Client ID|Client-ID|ID client)$/ })
    await expect(clientIdHeader).toBeVisible()
    await expect(clientIdHeader).toHaveCSS('text-transform', 'none')
    await expect(clientIdHeader.locator('div').first()).toHaveCSS('text-transform', 'none')

    await page.getByTestId('filters-and-saved-searches').click()
    const filtersDialog = page.getByRole('dialog').first()
    await expect(filtersDialog).toBeVisible()
    await expect(filtersDialog.locator('h3')).toHaveCSS('font-weight', '700')
    await expect(filtersDialog.locator('h4').first()).toHaveCSS('font-weight', '600')
    const notSeenInput = filtersDialog.getByRole('spinbutton', { name: /not seen|nicht gesehen|non vu/i }).first()
    await expect(notSeenInput).toBeVisible()
    await expect(notSeenInput).not.toHaveAttribute('placeholder')
    await expect(notSeenInput).toHaveAccessibleName(/not seen|nicht gesehen|non vu/i)
    await expect(
      filtersDialog
        .locator('span')
        .filter({ hasText: /not seen|nicht gesehen|non vu/i })
        .first(),
    ).toBeVisible()

    await page.keyboard.press('Escape')
    await page.getByTestId('global-search').press('Enter')
    const globalSearch = page.getByRole('dialog').getByRole('textbox', { name: /^(Filter|Filtre)$/i })
    await expect(globalSearch).toBeVisible()
    await expect(globalSearch).not.toHaveAttribute('placeholder')
  })

  test('datatable multiselect and settings popover', async ({ page }) => {
    await runUITest(page, {
      name: 'datatable-overview',
      route: '/clients',
      waitAfterNav: 5000,
      functional: async (p) => {
        await waitForTable(p)

        const settingsButton = p.getByTestId('table-settings')
        await settingsButton.waitFor({ state: 'visible', timeout: 10000 })
        await settingsButton.click()
        await p.waitForTimeout(300)

        const settingsDialog = p.locator('[role="dialog"]').first()
        await expect(settingsDialog).toBeVisible({ timeout: 5000 })

        // Select all rows via header checkbox (multiselect)
        const headerCheckbox = p.locator('thead [type="checkbox"], thead [role="checkbox"]').first()
        await expect(headerCheckbox).toBeVisible()
        await headerCheckbox.click()
        await p.waitForTimeout(400)
        // At least one row should now be checked
        const checkedRows = p.locator('tbody [type="checkbox"]:checked, tbody [aria-checked="true"]')
        await expect(checkedRows.first()).toBeVisible()
        await expect(p.getByTestId('client-quick-actions-trigger').first()).toHaveAccessibleName(
          new RegExp(`^${await checkedRows.count()}\\s`),
        )
      },
      vrMask: ['[class*="timestamp"]', '[class*="lastSeen"]'],
    })
  })
})
