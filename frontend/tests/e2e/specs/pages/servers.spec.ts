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
import type { Page } from '@playwright/test'
import { runUITest } from '../../runner/runUITest'
import { ensureQuickPanelOpen, waitForTable, getTableRowCount } from '../../utils/ui'
import en from '../../../../i18n/locales/opsi-webgui_en.json' with { type: 'json' }
import de from '../../../../i18n/locales/opsi-webgui_de.json' with { type: 'json' }
import fr from '../../../../i18n/locales/opsi-webgui_fr.json' with { type: 'json' }

test.describe('Servers', () => {
  test('Bool configuration creation hides multivalue and submits one boolean default', async ({ page }) => {
    let submittedConfig: unknown
    await page.route('**/opsidata/config', async (route) => {
      if (route.request().method() !== 'POST') return route.continue()
      submittedConfig = route.request().postDataJSON()
      await route.fulfill({ json: {} })
    })

    await page.goto('/servers', { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: en.config.create, exact: true }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByPlaceholder(en.config.idPlaceholder).fill('test.bool.config')
    await dialog.getByText('Unicode', { exact: true }).click()
    await page.getByRole('option', { name: 'Bool', exact: true }).click()
    await expect(dialog.getByRole('checkbox', { name: en.config.multiValue })).toHaveCount(0)
    await dialog.getByText('false', { exact: true }).click()
    await page.getByRole('option', { name: 'true', exact: true }).click()
    await dialog.getByRole('button', { name: en.common.create, exact: true }).click()
    await expect(dialog).toBeHidden()
    expect(submittedConfig).toEqual({
      configId: 'test.bool.config',
      type: 'BoolConfig',
      editable: true,
      multiValue: false,
      description: '',
      defaultValues: ['true'],
    })
  })

  test('Unicode configuration creation submits one multiline value list and selected defaults', async ({ page }) => {
    let submittedConfig: unknown
    await page.route('**/opsidata/config', async (route) => {
      if (route.request().method() !== 'POST') return route.continue()
      submittedConfig = route.request().postDataJSON()
      await route.fulfill({ json: {} })
    })

    await page.goto('/servers', { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: en.config.create, exact: true }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByPlaceholder(en.config.idPlaceholder).fill('test.unicode.config')
    await dialog.getByRole('checkbox', { name: en.config.multiValue }).click()

    const possibleValueInput = dialog.getByRole('textbox', { name: en.config.addPossibleValue })
    await possibleValueInput.fill('first\nline')
    await dialog.getByRole('button', { name: en.config.addPossibleValue }).click()
    await possibleValueInput.fill('second')
    await dialog.getByRole('button', { name: en.config.addPossibleValue }).click()

    const defaultSelectors = dialog.getByRole('checkbox', { name: /Set as default:/ })
    await defaultSelectors.nth(0).click()
    await defaultSelectors.nth(1).click()
    await dialog.getByRole('button', { name: en.common.create, exact: true }).click()
    await expect(dialog).toBeHidden()
    expect(submittedConfig).toEqual({
      configId: 'test.unicode.config',
      type: 'UnicodeConfig',
      editable: true,
      multiValue: true,
      description: '',
      possibleValues: ['first\nline', 'second'],
      defaultValues: ['first\nline', 'second'],
    })
  })

  test('clearing multivalue defaults keeps possible values and submits no defaults', async ({ page }) => {
    let submittedConfig: unknown
    await page.route('**/opsidata/config', async (route) => {
      if (route.request().method() !== 'POST') return route.continue()
      submittedConfig = route.request().postDataJSON()
      await route.fulfill({ json: {} })
    })

    await page.goto('/servers', { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: en.config.create, exact: true }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByPlaceholder(en.config.idPlaceholder).fill('test.unicode.empty-defaults')
    await dialog.getByRole('checkbox', { name: en.config.multiValue }).click()

    const possibleValueInput = dialog.getByRole('textbox', { name: en.config.addPossibleValue })
    for (const value of ['first', 'second']) {
      await possibleValueInput.fill(value)
      await dialog.getByRole('button', { name: en.config.addPossibleValue }).click()
    }

    const firstDefault = dialog.getByRole('checkbox', {
      name: en.config.defaultValueFor.replace('{value}', 'first'),
    })
    const secondDefault = dialog.getByRole('checkbox', {
      name: en.config.defaultValueFor.replace('{value}', 'second'),
    })
    const clearSelection = dialog.getByRole('button', { name: en.common.clearSelection, exact: true })
    await expect(clearSelection).toHaveCount(0)
    await firstDefault.click()
    await secondDefault.click()
    await expect(clearSelection).toBeVisible()
    await clearSelection.click()
    await expect(firstDefault).not.toBeChecked()
    await expect(secondDefault).not.toBeChecked()
    await expect(clearSelection).toHaveCount(0)

    const valuesRegion = dialog.getByRole('region', { name: en.common.values })
    await expect(valuesRegion).toContainText('first')
    await expect(valuesRegion).toContainText('second')
    await dialog.getByRole('button', { name: en.common.create, exact: true }).click()
    await expect(dialog).toBeHidden()
    expect(submittedConfig).toEqual({
      configId: 'test.unicode.empty-defaults',
      type: 'UnicodeConfig',
      editable: true,
      multiValue: true,
      description: '',
      possibleValues: ['first', 'second'],
      defaultValues: [],
    })
  })

  test('configuration values list scrolls and keeps remove controls aligned on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/servers', { waitUntil: 'networkidle' })
    await page.keyboard.press('Control+Shift+n')
    const dialog = page.getByRole('dialog')
    const possibleValueInput = dialog.getByRole('textbox', { name: en.config.addPossibleValue })
    for (let index = 0; index < 10; index++) {
      await possibleValueInput.fill(`entry-${index}`)
      await dialog.getByRole('button', { name: en.config.addPossibleValue }).click()
    }

    const multilineValue = Array.from({ length: 12 }, (_, index) => `line-${index}`).join('\n')
    await possibleValueInput.fill(multilineValue)
    await dialog.getByRole('button', { name: en.config.addPossibleValue }).click()

    const valuesRegion = dialog.getByRole('region', { name: en.common.values })
    await expect(valuesRegion).toBeVisible()
    await expect(valuesRegion).toHaveCSS('overflow-y', 'auto')
    const dimensions = await valuesRegion.evaluate((element) => ({
      clientHeight: element.clientHeight,
      scrollHeight: element.scrollHeight,
    }))
    expect(dimensions.scrollHeight).toBeGreaterThan(dimensions.clientHeight)
    await valuesRegion.focus()
    await valuesRegion.press('PageDown')
    await expect.poll(() => valuesRegion.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)

    const multilineValueRegion = dialog.getByRole('region', {
      name: en.config.possibleValueContent.replace('{value}', multilineValue),
    })
    await multilineValueRegion.focus()
    const multilineDimensions = await multilineValueRegion.evaluate((element) => ({
      clientHeight: element.clientHeight,
      scrollHeight: element.scrollHeight,
    }))
    expect(multilineDimensions.scrollHeight).toBeGreaterThan(multilineDimensions.clientHeight)
    await multilineValueRegion.press('PageDown')
    await expect.poll(() => multilineValueRegion.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)

    const singleValueRow = multilineValueRegion.locator('../..')
    const horizontalUsage = await singleValueRow.evaluate((row) => {
      const valueRegion = row.querySelector('[role="region"]')
      const removeButton = row.querySelector('button')
      if (!(valueRegion instanceof HTMLElement) || !(removeButton instanceof HTMLElement)) {
        throw new Error('Expected the multiline value region and remove button in the value row')
      }
      const valueRect = valueRegion.getBoundingClientRect()
      const removeRect = removeButton.getBoundingClientRect()
      const rowStyle = window.getComputedStyle(row)
      const gap = Number.parseFloat(rowStyle.columnGap)
      return {
        rowWidth: row.getBoundingClientRect().width,
        valueWidth: valueRect.width,
        gapToRemove: Math.abs(removeRect.left - valueRect.right - gap),
      }
    })
    expect(horizontalUsage.valueWidth).toBeGreaterThan(horizontalUsage.rowWidth * 0.5)
    expect(horizontalUsage.gapToRemove).toBeLessThanOrEqual(2)

    async function expectRemoveButtonAtRowEnd(value: string) {
      const removeButton = dialog.getByRole('button', {
        name: en.config.removePossibleValue.replace('{value}', value),
      })
      const alignment = await removeButton.evaluate((button) => {
        const row = button.parentElement!
        const rowRect = row.getBoundingClientRect()
        const buttonRect = button.getBoundingClientRect()
        const paddingRight = Number.parseFloat(window.getComputedStyle(row).paddingRight)
        return Math.abs(buttonRect.right - (rowRect.right - paddingRight))
      })
      expect(alignment).toBeLessThanOrEqual(2)
    }

    async function expectRowControlsVerticallyCentered(value: string, role: 'radio' | 'checkbox') {
      const removeButton = dialog.getByRole('button', {
        name: en.config.removePossibleValue.replace('{value}', value),
      })
      const row = removeButton.locator('..')
      const selector = row.getByRole(role)
      const valueRegion = row.getByRole('region')
      const rowCenter = await row.evaluate((element) => {
        const rowRect = element.getBoundingClientRect()
        return rowRect.top + rowRect.height / 2
      })
      const centerDifference = await Promise.all(
        [removeButton, selector, valueRegion].map((control) =>
          control.evaluate((element, center) => {
            const controlRect = element.getBoundingClientRect()
            return Math.abs(controlRect.top + controlRect.height / 2 - center)
          }, rowCenter),
        ),
      )
      for (const difference of centerDifference) expect(difference).toBeLessThanOrEqual(2)
    }

    await expectRemoveButtonAtRowEnd('entry-0')
    await expectRowControlsVerticallyCentered(multilineValue, 'radio')
    await dialog.getByRole('checkbox', { name: en.config.multiValue }).click()
    await expectRemoveButtonAtRowEnd('entry-0')
    await expectRowControlsVerticallyCentered(multilineValue, 'checkbox')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  })

  test('multiline configuration members are added through a dialog and remain distinct', async ({ page, baseURL }) => {
    let submittedValues: unknown
    await page.context().addCookies([
      { name: 'opsiconfd-session', value: 'config-editor-test', url: new URL(baseURL!).origin },
      { name: 'opsi-webgui-user-locale', value: 'en', url: new URL(baseURL!).origin },
    ])
    await page.addInitScript(() => {
      localStorage.setItem(
        'opsi-webgui-user',
        JSON.stringify({
          username: 'config-editor-test',
          usernameUpdated: Date.now(),
          sessionExpiry: 3600,
          sessionEndTime: new Date(Date.now() + 3600000).toISOString(),
        }),
      )
    })
    await page.route('**/addons/webgui/api/**', async (route) => {
      const pathname = new URL(route.request().url()).pathname
      let data: unknown = []
      if (pathname.endsWith('/user/opsiserver')) data = 'config.test.local'
      else if (pathname.endsWith('/user/configuration'))
        data = {
          user: 'config-editor-test',
          configuration: { read_only: false, server_write_access: true, client_creation: true },
        }
      else if (pathname.endsWith('/opsidata/depots'))
        data = [
          {
            id: 'config.test.local',
            depotId: 'config.test.local',
            type: 'OpsiConfigserver',
            description: 'Test depot',
          },
        ]
      else if (/groups|icons/.test(pathname)) data = {}
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'X-Total-Count': String(Array.isArray(data) ? data.length : 1) },
        body: JSON.stringify(data),
      })
    })
    await page.route('**/opsidata/config', async (route) => {
      if (route.request().method() !== 'GET') return route.continue()
      await route.fulfill({
        json: {
          general: [
            {
              configId: 'general.multilineMulti',
              description: '',
              type: 'UnicodeConfig',
              defaultValues: ['first\nline', 'second'],
              possibleValues: ['first\nline', 'second'],
              multiValue: true,
              editable: true,
              objects: {},
            },
            {
              configId: 'general.multilineFreeformMulti',
              description: '',
              type: 'UnicodeConfig',
              defaultValues: ['existing\nfree'],
              possibleValues: [],
              multiValue: true,
              editable: true,
              objects: {},
            },
            {
              configId: 'general.multilineSingle',
              description: '',
              type: 'UnicodeConfig',
              defaultValues: ['single\nline'],
              possibleValues: [],
              multiValue: false,
              editable: true,
              objects: {},
            },
          ],
        },
      })
    })
    await page.route('**/opsidata/config/values', async (route) => {
      if (route.request().method() !== 'POST') return route.continue()
      submittedValues = route.request().postDataJSON()
      await route.fulfill({ json: {} })
    })

    await page.goto('/servers?filter=', { waitUntil: 'networkidle' })
    await expect(page.getByRole('row', { name: /config\.test\.local/ })).toBeVisible()
    await page.getByTestId('servers-open-global-parameters-panel').click()
    const panel = page.getByTestId('detail-panel')
    await expect(panel).toBeVisible()

    const multiValuePicker = panel.getByRole('button', { name: en.common.value, exact: true })
    await multiValuePicker.click()
    const multiValueSearch = page.getByPlaceholder(en.groups.membersSearch)
    const multiValueAddRow = multiValueSearch.locator('xpath=ancestor::div[contains(@class, "sticky")]')
    const multiValueAddButton = multiValueAddRow.getByRole('button', { name: en.config.addMultilineValue, exact: true })
    const customValueAddButton = multiValueAddRow.getByRole('button', { name: en.common.add, exact: true })
    await multiValueSearch.fill('custom-entry')
    await multiValueSearch.press('Enter')
    await expect(multiValuePicker).toContainText('custom-entry')
    const clearSelection = page.getByRole('button', { name: en.common.clearSelection, exact: true })
    await expect(clearSelection).toHaveCount(0)
    await page.getByRole('button', { name: 'custom-entry', exact: true }).click()
    await expect(multiValuePicker).not.toContainText('custom-entry')
    await expect(page.getByRole('button', { name: 'second', exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'second', exact: true }).click()
    await expect(multiValuePicker).toContainText('first...')
    await expect(multiValuePicker).not.toContainText('second')

    await expect(panel.getByRole('button', { name: en.config.editValues, exact: true })).toHaveCount(0)
    await expect(panel.getByRole('textbox', { name: en.config.valueEntry.replace('{number}', '1') })).toHaveCount(0)
    await expect(multiValueAddButton).toHaveText('')
    const predefinedAddPlacement = await Promise.all([
      customValueAddButton.evaluate((element) => element.getBoundingClientRect()),
      multiValueAddButton.evaluate((element) => element.getBoundingClientRect()),
      multiValueAddRow.evaluate((element) => element.getBoundingClientRect()),
    ])
    expect(Math.abs(predefinedAddPlacement[0].top - predefinedAddPlacement[1].top)).toBeLessThanOrEqual(2)
    expect(predefinedAddPlacement[1].left).toBeGreaterThanOrEqual(predefinedAddPlacement[0].right)
    expect(predefinedAddPlacement[1].right).toBeLessThanOrEqual(predefinedAddPlacement[2].right + 2)
    await multiValueAddButton.click()

    const multiAddDialog = page.getByRole('dialog', { name: en.config.addMultilineValue })
    await expect(multiAddDialog).toBeVisible()
    const multiAddInput = multiAddDialog.getByRole('textbox', { name: en.config.addMultilineValue })
    const multiAddConfirm = multiAddDialog.getByRole('button', { name: en.common.add, exact: true })
    await expect(multiAddConfirm).toBeDisabled()
    await multiAddInput.fill(' \n\t')
    await expect(multiAddConfirm).toBeDisabled()
    await multiAddInput.fill('first\nline')
    await multiAddConfirm.click()
    await expect(multiAddDialog).toBeHidden()
    await expect(multiValuePicker).toContainText('first...')

    await multiValuePicker.click()
    await expect(multiValueAddButton).toBeVisible()
    await multiValueAddButton.click()
    await multiAddInput.fill('first\nline')
    await multiAddConfirm.click()
    await expect(multiValuePicker.getByText('first...', { exact: true })).toHaveCount(1)

    await multiValuePicker.click()
    await expect(multiValueAddButton).toBeVisible()
    await multiValueAddButton.click()
    await multiAddInput.fill('third\nfourth')
    await multiAddConfirm.click()
    await expect(multiValuePicker).toContainText('third...')

    const freeformRow = panel.getByText('general.multilineFreeformMulti', { exact: true }).locator('..').locator('..')
    const freeformInput = freeformRow.getByRole('textbox', { name: en.common.value, exact: true })
    await freeformInput.fill('free-single')
    await freeformInput.press('Enter')
    await expect(freeformRow).toContainText('free-single')
    const freeformAddButton = freeformRow.getByRole('button', { name: en.config.addMultilineValue, exact: true })
    await expect(freeformAddButton).toHaveText('')
    const addControlAlignment = await Promise.all([
      freeformInput.evaluate((element) => element.getBoundingClientRect()),
      freeformAddButton.evaluate((element) => element.getBoundingClientRect()),
    ])
    const inputCenter = addControlAlignment[0].top + addControlAlignment[0].height / 2
    const buttonCenter = addControlAlignment[1].top + addControlAlignment[1].height / 2
    expect(Math.abs(inputCenter - buttonCenter)).toBeLessThanOrEqual(2)
    expect(addControlAlignment[1].left).toBeGreaterThanOrEqual(addControlAlignment[0].right)
    const existingFreeValue = freeformRow.getByText('existing...', { exact: true }).locator('..')
    await existingFreeValue
      .getByRole('button', {
        name: en.config.editMultilineValueNumber.replace('{number}', '1'),
        exact: true,
      })
      .click()
    const freeformEditDialog = page.getByRole('dialog', { name: en.config.editMultilineValue, exact: true })
    const freeformEditInput = freeformEditDialog.getByRole('textbox', { name: en.config.editMultilineValue, exact: true })
    await expect(freeformEditDialog).toBeVisible()
    await expect(freeformEditInput).toHaveValue('existing\nfree')
    await freeformEditInput.fill('discard\nme')
    await freeformEditDialog.getByRole('button', { name: en.common.cancel, exact: true }).click()
    await expect(freeformEditDialog).toBeHidden()
    await expect(freeformRow).toContainText('existing...')
    await expect(freeformRow).toContainText('free-single')

    await freeformRow
      .getByText('existing...', { exact: true })
      .locator('..')
      .getByRole('button', {
        name: en.config.editMultilineValueNumber.replace('{number}', '1'),
        exact: true,
      })
      .click()
    await expect(freeformEditDialog).toBeVisible()
    await expect(freeformEditInput).toHaveValue('existing\nfree')
    await freeformEditInput.fill('updated\nfree')
    await freeformEditDialog.getByRole('button', { name: en.common.apply, exact: true }).click()
    await expect(freeformRow).toContainText('updated...')
    await expect(freeformRow).not.toContainText('existing...')
    await expect(freeformRow).toContainText('free-single')
    const freeSingleValue = freeformRow.getByText('free-single', { exact: true }).locator('..')
    await expect(
      freeSingleValue.getByRole('button', { name: en.config.editMultilineValueNumber.replace('{number}', '2'), exact: true }),
    ).toHaveCount(0)
    await freeSingleValue.getByRole('button', { name: en.config.removeValue.replace('{number}', '2'), exact: true }).click()
    await expect(freeformRow).not.toContainText('free-single')
    await expect(freeformRow).toContainText('updated...')

    await freeformAddButton.click()
    const freeformAddDialog = page.getByRole('dialog', { name: en.config.addMultilineValue })
    const freeformAddInput = freeformAddDialog.getByRole('textbox', { name: en.config.addMultilineValue })
    await freeformAddInput.fill('discard\nme')
    await freeformAddDialog.getByRole('button', { name: en.common.cancel }).click()
    await expect(freeformAddDialog).toBeHidden()
    await freeformAddButton.click()
    await freeformAddInput.fill('free\nentry')
    await freeformAddDialog.getByRole('button', { name: en.common.add, exact: true }).click()
    await expect(freeformRow).toContainText('free...')

    const singleEditButton = panel.getByRole('button', { name: en.common.editValue, exact: true })
    await singleEditButton.focus()
    await singleEditButton.press('Enter')
    const singleEditor = page.getByRole('dialog', { name: en.common.editValue, exact: true })
    await expect(singleEditor).toBeVisible()
    await singleEditor.getByRole('textbox').fill('  single\nvalue  ')
    await singleEditor.getByRole('button', { name: en.common.apply }).click()

    await panel.getByRole('button', { name: /unsaved changes/i }).click()
    await page.getByRole('dialog').getByRole('button', { name: en.common.saveAll }).click()
    await expect
      .poll(() => submittedValues)
      .toEqual([
        { configId: 'general.multilineMulti', value: ['first\nline', 'third\nfourth'] },
        { configId: 'general.multilineFreeformMulti', value: ['updated\nfree', 'free\nentry'] },
        { configId: 'general.multilineSingle', value: '  single\nvalue  ' },
      ])
  })

  for (const [locale, messages] of Object.entries({ en, de, fr })) {
    test(`configuration creation controls and guidance are translated in ${locale}`, async ({ page, baseURL }) => {
      await page.context().addCookies([{ name: 'opsi-webgui-user-locale', value: locale, url: baseURL! }])
      await page.goto('/servers', { waitUntil: 'networkidle' })
      await page.getByRole('button', { name: messages.config.create, exact: true }).click()
      const dialog = page.getByRole('dialog')
      await expect(dialog.getByRole('heading', { name: messages.config.create })).toBeVisible()
      await expect(dialog.getByRole('checkbox', { name: messages.config.multiValue })).toBeVisible()
      await expect(dialog.getByText(messages.common.values, { exact: true })).toBeVisible()
      await expect(dialog.getByText(messages.config.defaultSelectionHint, { exact: true })).toBeVisible()
      await expect(dialog.getByText(messages.common.default, { exact: true })).toHaveCount(0)

      const possibleValueInput = dialog.getByRole('textbox', { name: messages.config.addPossibleValue })
      await possibleValueInput.fill('first')
      await dialog.getByRole('button', { name: messages.config.addPossibleValue }).click()
      await expect(dialog.getByText(messages.config.defaultSelectionHint, { exact: true })).toBeVisible()
      await possibleValueInput.fill('second')
      await dialog.getByRole('button', { name: messages.config.addPossibleValue }).click()
      await dialog.getByRole('checkbox', { name: messages.config.multiValue }).click()
      const firstDefault = dialog.getByRole('checkbox', {
        name: messages.config.defaultValueFor.replace('{value}', 'first'),
      })
      await firstDefault.click()
      const clearSelection = dialog.getByRole('button', { name: messages.common.clearSelection, exact: true })
      await expect(clearSelection).toBeVisible()
      await clearSelection.click()
      await expect(firstDefault).not.toBeChecked()
      await expect(clearSelection).toHaveCount(0)
      await firstDefault.click()
      await dialog.getByRole('checkbox', { name: messages.config.defaultValueFor.replace('{value}', 'second') }).click()
      await dialog.getByRole('checkbox', { name: messages.config.multiValue }).click()
      await expect(dialog.getByText(messages.config.resolveDefaultsBeforeSingleValue)).toBeVisible()
      await expect(dialog.getByRole('checkbox', { name: messages.config.multiValue })).toBeChecked()
    })

    test(`servers navigation translates all labels in ${locale}`, async ({ page, baseURL }) => {
      await page.context().addCookies([{ name: 'opsi-webgui-user-locale', value: locale, url: baseURL! }])
      await page.goto('/servers', { waitUntil: 'networkidle' })
      const servers = page.getByTestId('nav-servers')
      if (!(await servers.textContent())?.trim()) {
        await page.getByRole('button', { name: /toggle sidebar|seitenleiste|barre latérale/i }).click()
      }
      for (const section of ['dashboard', 'servers', 'clients', 'products', 'groups', 'support'] as const) {
        await expect(page.getByTestId(`nav-${section}`)).toHaveText(messages[section].title)
      }
      const admin = page.locator('nav').getByRole('button', { name: messages.nav.admin, exact: true })
      await expect(admin).toBeVisible()
      if (!(await page.getByTestId('nav-admin-terminal').isVisible())) await admin.click()
      await expect(page.getByTestId('nav-admin-terminal')).toHaveText(messages.terminal.title)
      await expect(page.getByTestId('nav-admin-diagnostics')).toHaveText(messages.diag.title)
      await expect(page.getByTestId('nav-admin-maintenance')).toHaveText(messages.admin.maintenance)
      await page.getByRole('button', { name: messages.nav.sidebar }).click()
      await expect(servers).toHaveAttribute('title', messages.servers.title)
    })
  }

  test('servers navigation opens the list directly without a submenu', async ({ page }) => {
    await page.goto('/products', { waitUntil: 'networkidle' })
    const servers = page.getByTestId('nav-servers')
    await expect(servers).toHaveAttribute('href', /\/servers$/)
    await expect(page.locator('nav').getByRole('button', { name: /^(servers|serveurs)$/i })).toHaveCount(0)
    await expect(page.getByTestId('nav-servers-configuration-parameters')).toHaveCount(0)
    await servers.click()
    await expect(page).toHaveURL(/\/servers$/)
    await expect(page.locator('table')).toBeVisible()
    await page.getByRole('button', { name: /toggle sidebar|seitenleiste|barre latérale/i }).click()
    await expect(servers).toHaveAttribute('href', /\/servers$/)
  })

  test('servers configuration deep link preserves table context and browser history', async ({ page }) => {
    await page.goto('/servers', { waitUntil: 'networkidle' })
    await waitForTable(page)
    const serverId = await page.locator('tr[id^="servers-row-"]').first().getAttribute('id')
    expect(serverId).toBeTruthy()
    const id = serverId!.replace('servers-row-', '')
    const filter = 'server-panel-no-matching-row'
    await page.goto(`/servers?filter=${filter}`, { waitUntil: 'networkidle' })
    const context = () =>
      page.evaluate(() => ({
        selection: localStorage.getItem('opsi-webgui-selection'),
        filters: localStorage.getItem('opsi-webgui-datatable-filter-queries'),
        settings: localStorage.getItem('opsi-webgui-datatable-settings'),
      }))
    const before = await context()
    await navigateServerPanel(page, id, 'parameter')
    const panel = page.getByTestId('detail-panel')
    await expect(panel).toBeVisible()
    await expect(panel).toContainText(id)
    await expect(panel.getByRole('button', { name: /select server|server auswählen|sélectionner un serveur/i })).toHaveCount(0)
    await expect(page).toHaveURL(new RegExp(`filter=${filter}`))
    expect(await context()).toEqual(before)
    await page.goBack()
    await expect(panel).toBeHidden()
    await page.goForward()
    await expect(panel).toBeVisible()
    await page.reload({ waitUntil: 'networkidle' })
    await expect(panel).toBeVisible()
    expect(await context()).toEqual(before)
    await panel.getByRole('button', { name: /^(close|schließen|fermer|back|zurück|retour)$/i }).click()
    await expect(panel).toBeHidden()
    await expect(page).toHaveURL(new RegExp(`filter=${filter}`))
    await page.goto(`/servers?filter=${filter}&view=panel&server=missing-server.invalid`, { waitUntil: 'networkidle' })
    await expect(panel).toBeHidden()
    expect(await context()).toEqual(before)
  })

  test('servers configuration defaults remain available in a panel', async ({ page }) => {
    await page.goto('/servers?filter=', { waitUntil: 'networkidle' })
    await waitForTable(page)
    const selection = await page.evaluate(() => localStorage.getItem('opsi-webgui-selection'))
    expect(JSON.parse(selection || '{}').selectedServers.length).toBeGreaterThan(0)
    await page.getByTestId('servers-open-global-parameters-panel').click()
    const panel = page.getByTestId('detail-panel')
    await expect(panel).toBeVisible()
    await expect(panel).toContainText(/global parameters|globale parameter|paramètres globaux/i)
    await expect(page.locator('table')).toBeVisible()
    await expect(panel.getByRole('tablist')).toHaveCount(0)
    await expect(panel.getByRole('textbox', { name: /filter|filtre/i })).toBeVisible()
    await expect(panel.getByRole('button', { name: /refresh|aktualisieren|actualiser/i })).toBeVisible()
    const createConfiguration = /create configuration|konfiguration erstellen|créer.*configuration/i
    await expect(panel.getByRole('button', { name: createConfiguration })).toHaveCount(0)
    await expect(page.getByRole('button', { name: createConfiguration })).toBeVisible()
    await expect(page).not.toHaveURL(/[?&]server=/)
    expect(await page.evaluate(() => localStorage.getItem('opsi-webgui-selection'))).toBe(selection)
    await page.reload({ waitUntil: 'networkidle' })
    await expect(panel.getByRole('tablist')).toHaveCount(0)
    expect(await page.evaluate(() => localStorage.getItem('opsi-webgui-selection'))).toBe(selection)
    await panel.evaluate((element) => element.setAttribute('data-panel-continuity', 'global-parameters'))
    const serverId = JSON.parse(selection || '{}').selectedServers.at(-1)
    let releaseLookup: (() => void) | null = null
    await page.route('**/opsidata/depots?**', async (route) => {
      const filter = new URL(route.request().url()).searchParams.get('filterQuery')
      if (filter !== JSON.stringify({ id: [serverId] })) return route.continue()
      const response = await route.fetch()
      await new Promise<void>((resolve) => {
        releaseLookup = resolve
      })
      await route.fulfill({ response })
    })
    await navigateServerPanel(page, serverId)
    await expect.poll(() => releaseLookup !== null).toBe(true)
    await expect(panel).toBeVisible()
    await expect(panel).toHaveAttribute('data-panel-continuity', 'global-parameters')
    releaseLookup!()
    await expect(panel.getByRole('tab', { name: /attributes|attribute|attributs/i })).toBeVisible()
    await expect(panel.getByRole('tab', { name: /parameters|parameter|paramètres/i })).toBeVisible()
    await expect(panel).toHaveAttribute('data-panel-continuity', 'global-parameters')
    await page.getByTestId('servers-open-global-parameters-panel').click()
    await expect(panel.getByRole('tablist')).toHaveCount(0)
    await expect(panel).toHaveAttribute('data-panel-continuity', 'global-parameters')
    expect(await page.evaluate(() => localStorage.getItem('opsi-webgui-selection'))).toBe(selection)
  })

  async function navigateServerPanel(page: Page, server?: string, configType = 'attributes') {
    await page.evaluate(
      async ({ server, configType }) => {
        const root = document.querySelector('#__nuxt') as Element & {
          __vue_app__: { config: { globalProperties: { $router: { push: (to: unknown) => Promise<unknown> } } } }
        }
        await root.__vue_app__.config.globalProperties.$router.push({
          path: '/servers',
          query: server === undefined ? {} : { server, view: 'panel', configType },
        })
      },
      { server, configType },
    )
  }

  test('servers configuration protects edits and supports save and discard', async ({ page }) => {
    await page.goto('/servers', { waitUntil: 'networkidle' })
    await waitForTable(page)
    const rowId = await page.locator('tr[id^="servers-row-"]').first().getAttribute('id')
    const id = rowId!.replace('servers-row-', '')
    const writes: unknown[] = []
    await page
      .locator(`tr[id="servers-row-${id}"]`)
      .getByRole('button', { name: /configuration|konfiguration/i })
      .click()
    await expect(page).toHaveURL(/\/servers\?/)
    await expect(page.getByTestId('detail-panel')).toBeVisible()
    await page.route('**/opsidata/servers?**', async (route) => {
      await route.fulfill({ json: [{ id, description: 'Original description' }] })
    })
    await page.route(`**/opsidata/servers/${id}`, async (route) => {
      if (route.request().method() !== 'PUT') return route.continue()
      writes.push(route.request().postDataJSON())
      await route.fulfill({ json: {} })
    })
    await navigateServerPanel(page)
    await page
      .locator(`tr[id="servers-row-${id}"]`)
      .getByRole('button', { name: /configuration|konfiguration/i })
      .click()
    const panel = page.getByTestId('detail-panel')
    const description = panel.getByRole('textbox', { name: /description|beschreibung/i, exact: true })
    await expect(description).toHaveValue('Original description')
    await description.fill('Changed description')
    const close = panel.getByRole('button', { name: /^(close|schließen|fermer|back|zurück|retour)$/i })
    const dialog = page.getByRole('dialog')
    const stay = dialog.getByRole('button', { name: /stay on page|auf.*seite bleiben|rester sur/i })
    const leave = dialog.getByRole('button', { name: /leave anyway|trotzdem verlassen|quitter quand/i })
    await close.click()
    await expect(dialog).toBeVisible()
    await stay.click()
    const switching = navigateServerPanel(page, 'other-server.invalid')
    await expect(dialog).toBeVisible()
    await stay.click()
    await switching
    await expect(description).toHaveValue('Changed description')
    const closing = navigateServerPanel(page)
    await expect(dialog).toBeVisible()
    await stay.click()
    await closing
    await page.getByTestId('nav-products').click()
    await expect(dialog).toBeVisible()
    await stay.click()
    await expect(description).toHaveValue('Changed description')
    await panel.getByRole('button', { name: /unsaved changes|ungespeicherte änderungen|modifications non enregistrées/i }).click()
    await dialog.getByRole('button', { name: /save all|alles speichern|tout enregistrer/i }).click()
    await expect.poll(() => writes).toEqual([{ hostId: id, description: 'Changed description' }])
    await page.keyboard.press('Escape')
    await description.fill('Discarded description')
    await close.click()
    await leave.click()
    await expect(panel).toBeHidden()
    await navigateServerPanel(page, id)
    await expect(description).toHaveValue('Original description')
  })

  test('servers configuration ignores delayed targets after closing', async ({ page }) => {
    await page.goto('/servers', { waitUntil: 'networkidle' })
    await waitForTable(page)
    const rowId = await page.locator('tr[id^="servers-row-"]').first().getAttribute('id')
    const id = rowId!.replace('servers-row-', '')
    let releaseLookup: (() => void) | null = null
    await page.route('**/opsidata/depots?**', async (route) => {
      const filter = new URL(route.request().url()).searchParams.get('filterQuery')
      if (filter !== JSON.stringify({ id: [id] })) return route.continue()
      const response = await route.fetch()
      await new Promise<void>((resolve) => {
        releaseLookup = resolve
      })
      await route.fulfill({ response })
    })
    await navigateServerPanel(page, id)
    await expect.poll(() => releaseLookup !== null).toBe(true)
    await navigateServerPanel(page)
    releaseLookup!()
    await page.waitForLoadState('networkidle')
    await expect(page.getByTestId('detail-panel')).toBeHidden()
  })

  test('servers overview with quickpanel', async ({ page }) => {
    await runUITest(page, {
      name: 'servers',
      route: '/servers',
      waitAfterNav: 3000,
      docName: 'opsi-webgui-servers-overview',
      functional: async (p) => {
        await waitForTable(p)
        const count = await getTableRowCount(p)
        expect(count).toBeGreaterThan(0)

        // Select first server row so it shows in quickpanel overview
        const firstRow = p.locator('table tbody tr').first()
        if (await firstRow.isVisible().catch(() => false)) {
          await firstRow.click()
          await p.waitForTimeout(500)
        }

        await ensureQuickPanelOpen(p)
      },
    })
  })

  test('servers configuration', async ({ page }) => {
    await runUITest(page, {
      name: 'servers-config',
      route: '/servers?view=panel&configType=parameters',
      waitAfterNav: 3000,
      docName: 'opsi-webgui-servers-configuration',
      functional: async (p) => {
        // Config tabs should be present and switchable
        const tabs = p.getByRole('tab')
        if (
          await tabs
            .first()
            .isVisible()
            .catch(() => false)
        ) {
          const tabCount = await tabs.count()
          expect(tabCount).toBeGreaterThan(0)

          // Click second tab if available
          if (tabCount > 1) {
            await tabs.nth(1).click()
            await p.waitForTimeout(1000)
          }
        }
      },
      elementShots: [
        {
          name: 'opsi-webgui-server-create-configuration-button',
          captureSelector:
            'button:has-text("Neu"), button:has-text("New"), button:has-text("Hinzufügen"), button:has-text("Add"), button:has-text("Create")',
        },
        // New-config / add-config dialog
        {
          name: 'opsi-webgui-servers-new-config-dialog',
          captureSelector: '[role="dialog"]',
          before: async (p) => {
            const addBtn = p
              .locator(
                'button:has-text("Neu"), button:has-text("New"), button:has-text("Hinzufügen"), ' +
                  'button:has-text("Add"), button:has-text("Create"), ' +
                  '[aria-label*="add" i], [aria-label*="create" i], [aria-label*="neu" i]',
              )
              .first()
            if (await addBtn.isVisible().catch(() => false)) {
              await addBtn.click()
              await p.waitForTimeout(800)
            }
          },
          after: async (p) => {
            await p.keyboard.press('Escape')
            await p.waitForTimeout(200)
          },
        },
      ],
    })
  })
})
