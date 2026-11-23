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
import { seedClientSelection, waitForTable, getTableRowCount } from '../../utils/ui'

test.describe('Products', () => {
  test('splitter preserves standalone product panels and separate preferences', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await seedClientSelection(page)
    await page.goto('/products?type=localboot', { waitUntil: 'domcontentloaded' })
    const firstProduct = page.locator('tr[id^="products-localboot-row-"]').first()
    await expect(firstProduct, 'The localboot product table must contain a product').toBeVisible({ timeout: 30000 })
    await page
      .locator('tr[id^="products-localboot-row-"]')
      .first()
      .getByRole('button', { name: /^configuration|konfiguration$/i })
      .click()
    const handle = page.locator('[data-slot="handle"][role="separator"]')
    await expect(handle).toHaveCount(1)
    const before = await page.evaluate(() => JSON.parse(localStorage.getItem('opsi-webgui-ui') || '{}').panelWidths || {})
    await handle.focus()
    await page.keyboard.press('ArrowLeft')
    await expect
      .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('opsi-webgui-ui') || '{}').panelWidths?.products))
      .toBeGreaterThan(0)
    const after = await page.evaluate(() => JSON.parse(localStorage.getItem('opsi-webgui-ui') || '{}').panelWidths)
    expect(after.clients).toBe(before.clients)
    expect(after['clients/products']).toBe(before['clients/products'])
    await page
      .getByTestId('detail-panel')
      .getByRole('button', { name: /^(close|schließen|fermer)$/i })
      .click()
    await expect(handle).toHaveCount(0)
    await expect(page.locator('table')).toBeVisible()
    expect(errors).toEqual([])
  })

  test('products localboot overview and actions', async ({ page }) => {
    await seedClientSelection(page, { count: 2, source: 'quickpanel' })
    await runUITest(page, {
      name: 'products-localboot',
      route: '/products?type=localboot',
      docName: 'opsi-webgui-products-localboot',
      functional: async (p) => {
        await waitForTable(p)
        const count = await getTableRowCount(p)
        expect(count).toBeGreaterThan(0)

        const localbootTab = p
          .getByRole('tab')
          .filter({ hasText: /localboot/i })
          .first()
        const netbootTab = p
          .getByRole('tab')
          .filter({ hasText: /netboot/i })
          .first()

        if ((await localbootTab.isVisible().catch(() => false)) && (await netbootTab.isVisible().catch(() => false))) {
          await netbootTab.click()
          await expect(p.locator('tr[id^="products-netboot-row-"]').first()).toBeVisible({ timeout: 30000 })

          await localbootTab.click()
          await expect(p.locator('tr[id^="products-localboot-row-"]').first()).toBeVisible({ timeout: 30000 })
        }

        const table = p.getByRole('grid').filter({ has: p.locator('tr[id^="products-localboot-row-"]') })
        const headers = table.getByRole('columnheader')
        await expect.poll(() => headers.count()).toBeGreaterThan(1)

        const filterInput = p
          .locator('input[placeholder*="filter" i], input[placeholder*="suche" i], input[placeholder*="search" i]')
          .first()
        if (await filterInput.isVisible().catch(() => false)) {
          await filterInput.fill('opsi')
          await p.waitForTimeout(1200)
          expect(await getTableRowCount(p)).toBeGreaterThan(0)
          await filterInput.fill('')
          await p.waitForTimeout(600)
        }

        // Open the first row detail panel and verify that properties + dependencies load.
        const firstRow = p.locator('tr[id^="products-localboot-row-"]').first()
        await firstRow.getByRole('button', { name: /^(Configuration|Konfiguration)$/ }).click()

        const detailPanel = p.getByTestId('detail-panel')
        await expect(detailPanel).toBeVisible()
        if (await detailPanel.isVisible().catch(() => false)) {
          const propsTab = p
            .getByRole('tab')
            .filter({ hasText: /propert|eigenschaft/i })
            .first()
          if (await propsTab.isVisible().catch(() => false)) {
            await propsTab.click()
            await p.waitForTimeout(600)
            await expect(detailPanel.locator('input, select, textarea, button, [role="checkbox"]').first()).toBeVisible({
              timeout: 10000,
            })
          }

          const depTab = p
            .getByRole('tab')
            .filter({ hasText: /depend|abhängig/i })
            .first()
          if (await depTab.isVisible().catch(() => false)) {
            await depTab.click()
            await p.waitForTimeout(600)
            const depContent = detailPanel
              .locator('.form-row:visible')
              .or(detailPanel.getByText(/^(No data available|Keine Daten verfügbar|Aucune donnée disponible)$/))
              .first()
            await expect(depContent).toBeVisible({ timeout: 10000 })
          }
        }

        // Action-request dropdown/menu (non-destructive: open only).
        await firstRow.getByTestId('product-action-request').hover()
        await expect(p.getByRole('listbox')).toBeVisible()
        await p.keyboard.press('Escape')
        await expect(p.getByRole('listbox')).toBeHidden()
      },
      vrMask: ['[class*="timestamp"]', '[class*="time"]', '[class*="version"]'],
      elementShots: [
        {
          name: 'opsi-webgui-products-action-request-button',
          captureTestId: 'product-action-request',
        },
        {
          name: 'opsi-webgui-products-action-request-dropdown',
          captureSelector: '[role="listbox"]',
          before: async (p) => {
            await p.mouse.move(0, 0)
            await p.locator('tr[id^="products-localboot-row-"]').first().getByTestId('product-action-request').hover()
            await expect(p.getByRole('listbox')).toBeVisible()
          },
          after: async (p) => {
            await p.keyboard.press('Escape')
            await expect(p.getByRole('listbox')).toBeHidden()
          },
        },
        {
          name: 'opsi-webgui-products-properties-table',
          captureTestId: 'detail-panel',
          before: async (p) => {
            await p
              .locator('tr[id^="products-localboot-row-"]')
              .first()
              .getByRole('button', { name: /^(Configuration|Konfiguration)$/ })
              .click()
            const propsTab = p
              .getByTestId('detail-panel')
              .getByRole('tab')
              .filter({ hasText: /propert|eigenschaft|propriétés/i })
              .first()
            await propsTab.click()
            await expect(propsTab).toHaveAttribute('aria-selected', 'true')
          },
        },
        {
          name: 'opsi-webgui-products-dependencies-table',
          captureTestId: 'detail-panel',
          before: async (p) => {
            await p
              .locator('tr[id^="products-localboot-row-"]')
              .first()
              .getByRole('button', { name: /^(Configuration|Konfiguration)$/ })
              .click()
            const depTab = p
              .getByTestId('detail-panel')
              .getByRole('tab')
              .filter({ hasText: /depend|abhängig|dépend/i })
              .first()
            await depTab.click()
            await expect(depTab).toHaveAttribute('aria-selected', 'true')
          },
        },
      ],
    })
  })
})
