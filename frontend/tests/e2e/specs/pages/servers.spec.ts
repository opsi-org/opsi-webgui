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
import type { Locator, Page } from '@playwright/test'
import { runUITest } from '../../runner/runUITest'
import { ensureQuickPanelOpen, waitForTable, getTableRowCount } from '../../utils/ui'
import en from '../../../../i18n/locales/opsi-webgui_en.json' with { type: 'json' }
import de from '../../../../i18n/locales/opsi-webgui_de.json' with { type: 'json' }
import fr from '../../../../i18n/locales/opsi-webgui_fr.json' with { type: 'json' }

async function expectConfigurationAlertBelowHeader(dialog: Locator) {
  const alerts = dialog.getByTestId('configuration-alerts')
  await expect(alerts).toBeVisible()
  const [alertBounds, headingBounds] = await Promise.all([alerts.boundingBox(), dialog.getByRole('heading').first().boundingBox()])
  expect(alertBounds?.y ?? Number.NEGATIVE_INFINITY).toBeGreaterThanOrEqual((headingBounds?.y ?? 0) + (headingBounds?.height ?? 0))
  const [stackStyle, alertColors] = await Promise.all([
    alerts.evaluate((element) => {
      const style = getComputedStyle(element)
      return {
        position: style.position,
        backgroundColor: style.backgroundColor,
        paddingTop: style.paddingTop,
        paddingBottom: style.paddingBottom,
      }
    }),
    alerts
      .locator(':scope > *')
      .first()
      .evaluate((element) => {
        const getRgba = (color: string) => {
          const canvas = document.createElement('canvas')
          canvas.width = 1
          canvas.height = 1
          const context = canvas.getContext('2d')
          if (!context) throw new Error('Canvas 2D context is unavailable')
          context.fillStyle = color
          context.fillRect(0, 0, 1, 1)
          return Array.from(context.getImageData(0, 0, 1, 1).data)
        }
        const surfaceProbe = document.createElement('div')
        surfaceProbe.style.backgroundColor = 'var(--color-surface-elevated)'
        document.body.append(surfaceProbe)
        const surface = getComputedStyle(surfaceProbe).backgroundColor
        surfaceProbe.remove()
        return {
          alert: getRgba(getComputedStyle(element).backgroundColor),
          surface: getRgba(surface),
        }
      }),
  ])
  expect(stackStyle.position).toBe('sticky')
  expect(stackStyle.backgroundColor).toBe('rgba(0, 0, 0, 0)')
  expect(stackStyle.paddingTop).toBe('0px')
  expect(stackStyle.paddingBottom).toBe('16px')
  expect(alertColors.alert[3]).toBe(255)
  expect(alertColors.alert.slice(0, 3)).not.toEqual(alertColors.surface.slice(0, 3))
}

const inlineMultilineValue = `${'inline-preview-'.repeat(7)}\nsecond line`
const editMultilineValue = 'staged multiline value\nsecond line'

async function setupGlobalConfigEditing(
  page: Page,
  overrides: Partial<{
    possibleValues: string[]
    defaultValues: string[]
    value: string[]
    editable: boolean
  }> = {},
) {
  await page.setViewportSize({ width: 900, height: 420 })
  const state = {
    configuration: {
      configId: 'general.editable',
      description: 'Original description',
      type: 'UnicodeConfig' as 'UnicodeConfig' | 'BoolConfig',
      possibleValues: ['first', 'second', 'third', inlineMultilineValue, editMultilineValue],
      defaultValues: ['first'],
      value: ['first'],
      multiValue: true,
      editable: true,
      ...overrides,
    },
    lockedConfiguration: {
      configId: 'general.locked',
      description: 'Non-editable values',
      type: 'UnicodeConfig',
      possibleValues: ['locked'],
      defaultValues: ['locked'],
      value: 'locked',
      multiValue: false,
      editable: false,
    },
    lastValueConfiguration: {
      configId: 'general.last-value',
      description: 'Last possible value',
      type: 'UnicodeConfig',
      possibleValues: ['only-value'],
      defaultValues: ['only-value'],
      value: 'only-value',
      multiValue: false,
      editable: true,
    },
    removalRequests: [] as Array<{ configId: string; value: string }>,
    updateRequest: null as Record<string, unknown> | null,
    lockedUpdateRequest: null as Record<string, unknown> | null,
  }

  await page.route('**/addons/webgui/api/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname
    let data: unknown = []
    if (pathname.endsWith('/user/opsiserver')) data = 'config.test.local'
    else if (pathname.endsWith('/user/configuration')) {
      data = {
        user: 'global-config-edit-test',
        configuration: { read_only: false, server_write_access: true, client_creation: true },
      }
    } else if (pathname.endsWith('/opsidata/depots')) {
      data = [{ id: 'config.test.local', depotId: 'config.test.local', type: 'OpsiConfigserver', description: 'Test depot' }]
    } else if (/groups|icons/.test(pathname)) data = {}
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'X-Total-Count': String(Array.isArray(data) ? data.length : 1) },
      body: JSON.stringify(data),
    })
  })
  await page.route('**/opsidata/config**', async (route) => {
    const method = route.request().method()
    const pathname = new URL(route.request().url()).pathname
    if (method === 'GET' && pathname.endsWith('/opsidata/config')) {
      const { configId, description, type, possibleValues, value, multiValue, editable } = state.configuration
      const configuration = { configId, description, type, possibleValues, value, multiValue, editable }
      await route.fulfill({ json: { general: [configuration, state.lockedConfiguration, state.lastValueConfiguration] } })
    } else if (method === 'POST' && pathname.endsWith('/opsidata/config/values/remove')) {
      const request = route.request().postDataJSON() as { configId: string; value: string }
      state.removalRequests.push(request)
      if (request.configId === state.configuration.configId) {
        state.configuration = {
          ...state.configuration,
          possibleValues: state.configuration.possibleValues.filter((value) => value !== request.value),
          defaultValues: state.configuration.defaultValues.filter((value) => value !== request.value),
          value: state.configuration.value.filter((value) => value !== request.value),
        }
      } else {
        state.lastValueConfiguration = {
          ...state.lastValueConfiguration,
          possibleValues: state.lastValueConfiguration.possibleValues.filter((value) => value !== request.value),
          defaultValues: state.lastValueConfiguration.defaultValues.filter((value) => value !== request.value),
          value: '',
        }
      }
      await route.fulfill({ json: 'removed' })
    } else if (method === 'PUT' && pathname.endsWith('/opsidata/config/general.editable')) {
      const body = route.request().postDataJSON() as Record<string, unknown>
      state.updateRequest = body
      state.configuration = {
        configId: String(body.configId),
        description: String(body.description ?? ''),
        type: body.type === 'BoolConfig' ? 'BoolConfig' : 'UnicodeConfig',
        possibleValues: Array.isArray(body.possibleValues) ? (body.possibleValues as string[]) : [],
        defaultValues: Array.isArray(body.defaultValues) ? (body.defaultValues as string[]) : [],
        value: Array.isArray(body.defaultValues) ? (body.defaultValues as string[]) : [],
        multiValue: body.multiValue === true,
        editable: body.editable === true,
      }
      await route.fulfill({ json: body })
    } else if (method === 'PUT' && pathname.endsWith('/opsidata/config/general.locked')) {
      state.lockedUpdateRequest = route.request().postDataJSON() as Record<string, unknown>
      state.lockedConfiguration = { ...state.lockedConfiguration, description: String(state.lockedUpdateRequest.description ?? '') }
      await route.fulfill({ json: state.lockedUpdateRequest })
    } else {
      await route.continue()
    }
  })

  await page.goto('/servers?filter=', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('servers-open-global-parameters-panel').click()
  const panel = page.getByTestId('detail-panel')
  const row = panel.locator('.param-tree-node').filter({ hasText: state.configuration.configId }).last()
  return { state, panel, row }
}

test.describe('Servers', () => {
  test('Bool configuration creation hides multivalue and submits one boolean default', async ({ page }) => {
    let submittedConfig: unknown
    await page.route('**/opsidata/config', async (route) => {
      if (route.request().method() !== 'POST') return route.continue()
      submittedConfig = route.request().postDataJSON()
      await route.fulfill({ json: {} })
    })

    await page.goto('/servers', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: en.config.create, exact: true }).click()
    const dialog = page.getByRole('dialog')
    const configId = dialog.getByRole('textbox', { name: en.config.id, exact: true })
    const create = dialog.getByRole('button', { name: en.common.create, exact: true })
    await expect(create).toBeDisabled()
    await configId.fill('test.bool.config')
    await expect(create).toBeEnabled()
    await dialog.getByText('Unicode', { exact: true }).click()
    await page.getByRole('option', { name: 'Bool', exact: true }).click()
    await expect(dialog.getByRole('checkbox', { name: en.config.multiValue })).toHaveCount(0)
    await dialog.getByText('false', { exact: true }).click()
    await page.getByRole('option', { name: 'true', exact: true }).click()
    await create.click()
    await expect(dialog).toBeHidden()
    await expect(page.getByText(en.config.createSuccess, { exact: true })).toBeVisible()
    expect(submittedConfig).toEqual({
      configId: 'test.bool.config',
      type: 'BoolConfig',
      editable: true,
      multiValue: false,
      description: '',
      defaultValues: ['true'],
    })
  })

  test('configuration feedback uses one alert area and keeps dismissible alerts closable', async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 520 })
    await page.route('**/opsidata/config', async (route) => {
      if (route.request().method() !== 'POST') return route.continue()
      await route.fulfill({ status: 500, json: { message: 'Create test failure' } })
    })

    await page.goto('/servers', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: en.config.create, exact: true }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('textbox', { name: en.config.id, exact: true }).fill('test.feedback.config')
    const multiValue = dialog.getByRole('checkbox', { name: en.config.multiValue })
    await multiValue.click()

    const possibleValueInput = dialog.getByRole('textbox', {
      name: en.config.addPossibleValue,
      exact: true,
    })
    for (const value of ['first', 'second', ...Array.from({ length: 12 }, (_, index) => `value-${index}`)]) {
      await possibleValueInput.fill(value)
      await dialog.getByRole('button', { name: en.config.addPossibleValue, exact: true }).click()
    }
    await dialog.getByRole('checkbox', { name: en.config.defaultValueFor.replace('{value}', 'first') }).click()
    const secondDefault = dialog.getByRole('checkbox', { name: en.config.defaultValueFor.replace('{value}', 'second') })
    await secondDefault.click()
    await dialog.getByText('Unicode', { exact: true }).click()
    await page.getByRole('option', { name: 'Bool', exact: true }).click()

    const modeError = dialog.getByRole('alert').filter({ hasText: en.config.resolveDefaultsBeforeSingleValue })
    await expect(modeError).toBeVisible()
    await expect(multiValue).toBeChecked()
    await expect(multiValue).toHaveAttribute('aria-describedby', 'config-mode-error')
    await secondDefault.click()
    await expect(modeError).toHaveCount(0)

    await dialog.getByRole('button', { name: en.common.create, exact: true }).click()
    let alerts = dialog.getByTestId('configuration-alerts')
    await expect(alerts).toContainText(en.common.error)
    await expect(alerts).toContainText('Create test failure')
    await expectConfigurationAlertBelowHeader(dialog)
    const scrollContainer = dialog.locator('.overflow-y-auto').first()
    const initialAlertY = (await alerts.boundingBox())?.y
    await scrollContainer.evaluate((element) => {
      element.scrollTop = element.scrollHeight
    })
    await expect.poll(() => scrollContainer.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
    await expect.poll(async () => (await alerts.boundingBox())?.y).toBe(initialAlertY)

    const configIdInput = dialog.getByRole('textbox', { name: en.config.id, exact: true })
    await configIdInput.focus()
    await expect
      .poll(async () => {
        const [alertBounds, inputBounds] = await Promise.all([alerts.boundingBox(), configIdInput.boundingBox()])
        return (inputBounds?.y ?? 0) >= (alertBounds?.y ?? 0) + (alertBounds?.height ?? 0)
      })
      .toBe(true)

    await alerts.getByRole('button').click()
    await expect(dialog.getByTestId('configuration-alerts')).toHaveCount(0)
    await expect(multiValue).toBeChecked()
  })

  test('Unicode configuration creation submits one multiline value list and selected defaults', async ({ page }) => {
    let submittedConfig: unknown
    await page.route('**/opsidata/config', async (route) => {
      if (route.request().method() !== 'POST') return route.continue()
      submittedConfig = route.request().postDataJSON()
      await route.fulfill({ json: {} })
    })

    await page.goto('/servers', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: en.config.create, exact: true }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('textbox', { name: en.config.id, exact: true }).fill('test.unicode.config')
    await dialog.getByRole('checkbox', { name: en.config.multiValue }).click()

    const possibleValueInput = dialog.getByRole('textbox', {
      name: en.config.addPossibleValue,
      exact: true,
    })
    await possibleValueInput.fill('first\nline')
    await dialog.getByRole('button', { name: en.config.addPossibleValue, exact: true }).click()
    await possibleValueInput.fill('second')
    await dialog.getByRole('button', { name: en.config.addPossibleValue, exact: true }).click()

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

  test('switching to single value retains the first selected default', async ({ page }) => {
    let submittedConfig: unknown
    await page.route('**/opsidata/config', async (route) => {
      if (route.request().method() !== 'POST') return route.continue()
      submittedConfig = route.request().postDataJSON()
      await route.fulfill({ json: {} })
    })

    await page.goto('/servers', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: en.config.create, exact: true }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('textbox', { name: en.config.id, exact: true }).fill('test.unicode.single-default')
    const multiValue = dialog.getByRole('checkbox', { name: en.config.multiValue })
    await multiValue.click()
    const input = dialog.getByRole('textbox', { name: en.config.addPossibleValue, exact: true })
    for (const value of ['first', 'second']) {
      await input.fill(value)
      await dialog.getByRole('button', { name: en.config.addPossibleValue, exact: true }).click()
    }
    await dialog.getByRole('checkbox', { name: en.config.defaultValueFor.replace('{value}', 'second') }).click()
    await dialog.getByRole('checkbox', { name: en.config.defaultValueFor.replace('{value}', 'first') }).click()
    await multiValue.click()
    await expect(multiValue).not.toBeChecked()
    await expect(
      dialog
        .getByRole('region', { name: en.config.possibleValueContent.replace('{value}', 'second') })
        .locator('..')
        .getByRole('radio'),
    ).toBeChecked()
    await expect(
      dialog
        .getByRole('region', { name: en.config.possibleValueContent.replace('{value}', 'first') })
        .locator('..')
        .getByRole('radio'),
    ).not.toBeChecked()
    await expect(dialog.getByText(en.config.resolveDefaultsBeforeSingleValue)).toHaveCount(0)
    await dialog.getByRole('button', { name: en.common.create, exact: true }).click()
    await expect(dialog).toBeHidden()
    expect(submittedConfig).toEqual({
      configId: 'test.unicode.single-default',
      type: 'UnicodeConfig',
      editable: true,
      multiValue: false,
      description: '',
      possibleValues: ['first', 'second'],
      defaultValues: ['second'],
    })
  })

  test('clearing multivalue defaults keeps possible values and submits no defaults', async ({ page }) => {
    let submittedConfig: unknown
    await page.route('**/opsidata/config', async (route) => {
      if (route.request().method() !== 'POST') return route.continue()
      submittedConfig = route.request().postDataJSON()
      await route.fulfill({ json: {} })
    })

    await page.goto('/servers', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: en.config.create, exact: true }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('textbox', { name: en.config.id, exact: true }).fill('test.unicode.empty-defaults')
    await dialog.getByRole('checkbox', { name: en.config.multiValue }).click()
    const noDefaults = dialog.getByRole('radio', { name: en.config.noDefaults, exact: true })
    const clearDefaults = dialog.getByRole('button', { name: en.common.clearSelection, exact: true })
    await expect(noDefaults).toHaveCount(0)
    await expect(clearDefaults).toHaveCount(0)

    const possibleValueInput = dialog.getByRole('textbox', {
      name: en.config.addPossibleValue,
      exact: true,
    })
    for (const value of ['first', 'second']) {
      await possibleValueInput.fill(value)
      await dialog.getByRole('button', { name: en.config.addPossibleValue, exact: true }).click()
    }
    await expect(clearDefaults).toHaveCount(0)

    const firstDefault = dialog.getByRole('checkbox', {
      name: en.config.defaultValueFor.replace('{value}', 'first'),
    })
    const secondDefault = dialog.getByRole('checkbox', {
      name: en.config.defaultValueFor.replace('{value}', 'second'),
    })
    await firstDefault.click()
    await expect(clearDefaults).toBeVisible()
    await firstDefault.click()
    await expect(clearDefaults).toHaveCount(0)
    await firstDefault.click()
    await secondDefault.click()
    await clearDefaults.click()
    await expect(firstDefault).not.toBeChecked()
    await expect(secondDefault).not.toBeChecked()
    await expect(clearDefaults).toHaveCount(0)
    await expect(dialog.getByRole('checkbox', { name: en.config.multiValue })).toBeChecked()

    const valuesRegion = dialog.getByRole('region', { name: en.config.possibleValues })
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
    await page.setViewportSize({ width: 390, height: 420 })
    await page.goto('/servers', { waitUntil: 'domcontentloaded' })
    await page.keyboard.press('Control+Shift+n')
    const dialog = page.getByRole('dialog')
    const configIdInput = dialog.getByRole('textbox', { name: en.config.id, exact: true })
    const configIdLabel = dialog.locator('label').filter({ hasText: en.config.id }).first()
    await expect(configIdLabel).toBeVisible()
    await expect(configIdInput).toBeVisible()
    await expect(configIdInput).not.toHaveAttribute('placeholder')
    const [labelBounds, inputBounds, dialogBounds] = await Promise.all([
      configIdLabel.boundingBox(),
      configIdInput.boundingBox(),
      dialog.boundingBox(),
    ])
    expect(labelBounds).not.toBeNull()
    expect(inputBounds).not.toBeNull()
    expect(dialogBounds).not.toBeNull()
    expect(labelBounds!.y + labelBounds!.height).toBeLessThan(inputBounds!.y)
    expect(dialogBounds!.x).toBeGreaterThanOrEqual(0)
    expect(dialogBounds!.x + dialogBounds!.width).toBeLessThanOrEqual(390)
    const formRegion = dialog.getByRole('region', { name: en.config.title })
    await dialog.getByRole('button', { name: en.common.close }).focus()
    await page.keyboard.press('Tab')
    await expect(formRegion).toBeFocused()
    await expect(formRegion).not.toHaveCSS('box-shadow', 'none')
    await page.keyboard.press('Tab')
    await expect(configIdInput).toBeFocused()

    const possibleValueInput = dialog.getByRole('textbox', {
      name: en.config.addPossibleValue,
      exact: true,
    })
    for (let index = 0; index < 10; index++) {
      await possibleValueInput.fill(`entry-${index}`)
      await dialog.getByRole('button', { name: en.config.addPossibleValue, exact: true }).click()
    }

    const multilineValue = Array.from({ length: 12 }, (_, index) => `line-${index}`).join('\n')
    await possibleValueInput.fill(multilineValue)
    await dialog.getByRole('button', { name: en.config.addPossibleValue, exact: true }).click()

    const modalBody = formRegion.locator('..')
    await expect(modalBody).toHaveCSS('overflow-y', 'auto')
    const modalDimensions = await modalBody.evaluate((element) => ({
      clientHeight: element.clientHeight,
      scrollHeight: element.scrollHeight,
    }))
    expect(modalDimensions.scrollHeight).toBeGreaterThan(modalDimensions.clientHeight)
    await formRegion.focus()
    await formRegion.press('PageDown')
    await expect.poll(() => modalBody.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
    await expect(dialog.getByRole('button', { name: en.common.cancel })).toBeVisible()
    await expect(dialog.getByRole('button', { name: en.common.create, exact: true })).toBeVisible()

    const valuesRegion = dialog.getByRole('region', { name: en.config.possibleValues })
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

  test('global parameters show empty definitions without changing host-specific values', async ({ page, baseURL }) => {
    await page.context().addCookies([
      { name: 'opsiconfd-session', value: 'empty-config-test', url: new URL(baseURL!).origin },
      { name: 'opsi-webgui-user-locale', value: 'en', url: new URL(baseURL!).origin },
    ])
    await page.addInitScript(() => {
      localStorage.setItem(
        'opsi-webgui-user',
        JSON.stringify({
          username: 'empty-config-test',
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
      else if (pathname.endsWith('/user/configuration')) {
        data = {
          user: 'empty-config-test',
          configuration: { read_only: false, server_write_access: true, client_creation: true },
        }
      } else if (pathname.endsWith('/opsidata/depots')) {
        data = [
          {
            id: 'config.test.local',
            depotId: 'config.test.local',
            type: 'OpsiConfigserver',
            description: 'Test depot',
          },
        ]
      } else if (pathname.endsWith('/opsidata/config/objects/config.test.local')) {
        data = {
          general: [
            {
              configId: 'general.hostSpecific',
              description: '',
              type: 'UnicodeConfig',
              possibleValues: [],
              multiValue: false,
              editable: true,
              objects: { 'config.test.local': 'host-specific value' },
            },
          ],
        }
      } else if (/groups|icons/.test(pathname)) data = {}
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
              configId: 'general.emptyBool',
              description: '',
              type: 'BoolConfig',
              value: false,
              possibleValues: [],
              multiValue: false,
              editable: false,
            },
            {
              configId: 'general.emptyUnicode',
              description: '',
              type: 'UnicodeConfig',
              value: '',
              possibleValues: [],
              multiValue: false,
              editable: true,
            },
          ],
        },
      })
    })

    await page.goto('/servers?filter=', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('servers-open-global-parameters-panel').click()
    const panel = page.getByTestId('detail-panel')
    await expect(panel.getByText('general.emptyBool', { exact: true })).toBeVisible()
    await expect(panel.getByText('general.emptyUnicode', { exact: true })).toBeVisible()

    const serverRow = page.getByRole('row', { name: /config\.test\.local/ })
    await serverRow.getByRole('button', { name: en.config.title }).click()
    await panel.getByRole('tab', { name: en.config.params }).click()
    const hostSpecificRow = panel.getByText('general.hostSpecific', { exact: true }).locator('..').locator('..')
    await expect(hostSpecificRow.getByRole('textbox', { name: en.common.value })).toHaveValue('host-specific value')
  })

  test('selecting global possible values does not remove them', async ({ page }) => {
    const { state, row } = await setupGlobalConfigEditing(page)
    const valueControl = row.getByRole('button', { name: en.common.value, exact: true })
    const firstRemovalConfirmationText = en.config.removePossibleValueConfirm
      .replace('{value}', 'first')
      .replace('{configId}', state.configuration.configId)

    await valueControl.click()
    await page.getByRole('button', { name: 'second', exact: true }).click()
    await page.getByRole('button', { name: 'first', exact: true }).click()
    await expect(page.getByRole('button', { name: 'first', exact: true })).toHaveAttribute('aria-pressed', 'false')
    await expect(page.getByRole('button', { name: 'second', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByText(firstRemovalConfirmationText, { exact: true })).toHaveCount(0)
    expect(state.removalRequests).toHaveLength(0)
  })

  test('global possible value removal requires confirmation', async ({ page }) => {
    const { state, row } = await setupGlobalConfigEditing(page)
    const { configuration, removalRequests } = state
    const valueControl = row.getByRole('button', { name: en.common.value, exact: true })
    const firstRemovalConfirmationText = en.config.removePossibleValueConfirm
      .replace('{value}', 'first')
      .replace('{configId}', configuration.configId)

    const removeFirstLabel = en.config.removePossibleValue.replace('{value}', 'first')
    const removeFirst = page.getByRole('button', { name: removeFirstLabel })
    await valueControl.click()
    await removeFirst.focus()
    await removeFirst.click()
    let confirmation = page.getByRole('dialog').last()
    await expect(confirmation).toContainText(firstRemovalConfirmationText)
    await confirmation.getByRole('button', { name: en.common.cancel }).click()
    expect(removalRequests).toHaveLength(0)

    if (!(await removeFirst.isVisible())) await valueControl.click()
    await removeFirst.focus()
    await removeFirst.click()
    confirmation = page.getByRole('dialog').last()
    const confirmFirstRemoval = confirmation.getByRole('button', { name: en.common.remove })
    await confirmFirstRemoval.focus()
    await page.keyboard.press('Enter')
    await expect.poll(() => removalRequests).toEqual([{ configId: 'general.editable', value: 'first' }])
    await expect.poll(() => state.configuration.defaultValues).toEqual([])

    const inlineMultilineLabel = en.config.removePossibleValue.replace('{value}', inlineMultilineValue.replace(/\s+/g, ' '))
    let removeInlineMultiline = page.getByRole('button', { name: inlineMultilineLabel })
    if (!(await removeInlineMultiline.isVisible())) await valueControl.click()
    await removeInlineMultiline.hover()
    const inlineMultilinePreview = `${inlineMultilineValue.split('\n')[0].slice(0, 79)}…`
    const inlineMultilineTooltip = page.getByRole('tooltip')
    await expect(inlineMultilineTooltip).toContainText(en.config.removePossibleValue.replace('{value}', inlineMultilinePreview))
    await expect(inlineMultilineTooltip).not.toContainText('second line')
    await removeInlineMultiline.click()
    confirmation = page.getByRole('dialog').last()
    const multilineRemovalText = en.config.removePossibleValueConfirm
      .replace('{value}', inlineMultilinePreview)
      .replace('{configId}', configuration.configId)
    await expect(confirmation).toContainText(multilineRemovalText)
    await expect(confirmation.getByRole('heading')).toHaveText(en.config.removePossibleValueTitle)
    await confirmation.getByRole('button', { name: en.common.remove }).click()
    await expect.poll(() => removalRequests).toHaveLength(2)
    await expect.poll(() => state.configuration.possibleValues).not.toContain(inlineMultilineValue)
  })

  test('removing the last global possible value keeps the configuration visible', async ({ page }) => {
    const { state, panel } = await setupGlobalConfigEditing(page)
    const lastValueRow = panel.locator('.param-tree-node').filter({ hasText: state.lastValueConfiguration.configId }).last()
    const lastValueControl = lastValueRow.getByRole('button', { name: en.common.value, exact: true })
    await lastValueControl.click()
    await page.getByRole('button', { name: en.config.removePossibleValue.replace('{value}', 'only-value') }).click()
    const confirmation = page.getByRole('dialog').last()
    await confirmation.getByRole('button', { name: en.common.remove }).click()
    await expect.poll(() => state.lastValueConfiguration.possibleValues).toEqual([])
    await expect(lastValueRow).toBeVisible()
    await expect(page.getByRole('button', { name: en.config.removePossibleValue.replace('{value}', 'only-value') })).toHaveCount(0)
  })

  test('configuration editor confirms multivalue changes', async ({ page }) => {
    const { state, row } = await setupGlobalConfigEditing(page, { value: ['second', 'first'] })
    await row.getByRole('button', { name: en.config.editConfiguration.replace('{configId}', state.configuration.configId) }).click()
    const editor = page.getByRole('dialog').last()
    const configIdInput = editor.getByRole('textbox', { name: en.config.id, exact: true })
    await expect(configIdInput).toBeDisabled()

    const multiValueCheckbox = editor.getByRole('checkbox', { name: en.config.multiValue })
    await expect(multiValueCheckbox).toBeChecked()
    await multiValueCheckbox.click()
    let confirmation = page.getByRole('dialog').last()
    await expect(confirmation).toContainText(en.config.multiValueChangeConfirm.replace('{configId}', state.configuration.configId))
    await confirmation.getByRole('button', { name: en.common.cancel }).click()
    await expect(multiValueCheckbox).toBeChecked()
    await expect(editor.getByRole('checkbox', { name: en.config.defaultValueFor.replace('{value}', 'first') })).toBeChecked()
    await expect(editor.getByRole('checkbox', { name: en.config.defaultValueFor.replace('{value}', 'second') })).toBeChecked()

    await multiValueCheckbox.click()
    confirmation = page.getByRole('dialog').last()
    const confirmMultiValueChange = confirmation.getByRole('button', { name: en.common.ok })
    await confirmMultiValueChange.focus()
    await page.keyboard.press('Enter')
    await expect(multiValueCheckbox).not.toBeChecked()
    await expect(
      editor
        .getByRole('region', { name: en.config.possibleValueContent.replace('{value}', 'second') })
        .locator('..')
        .getByRole('radio'),
    ).toBeChecked()
    await expect(
      editor
        .getByRole('region', { name: en.config.possibleValueContent.replace('{value}', 'first') })
        .locator('..')
        .getByRole('radio'),
    ).not.toBeChecked()

    await multiValueCheckbox.click()
    confirmation = page.getByRole('dialog').last()
    const confirmMultiValueEnable = confirmation.getByRole('button', { name: en.common.ok })
    await confirmMultiValueEnable.focus()
    await page.keyboard.press('Enter')
    await expect(multiValueCheckbox).toBeChecked()
    await expect(editor.getByRole('checkbox', { name: en.config.defaultValueFor.replace('{value}', 'second') })).toBeChecked()
    await expect(editor.getByRole('checkbox', { name: en.config.defaultValueFor.replace('{value}', 'first') })).not.toBeChecked()
  })

  test('staged configuration alerts stay visible while scrolling and discard on cancel', async ({ page }) => {
    const { state, row } = await setupGlobalConfigEditing(page)
    await row.getByRole('button', { name: en.config.editConfiguration.replace('{configId}', state.configuration.configId) }).click()
    const editor = page.getByRole('dialog').last()
    const removeThirdLabel = en.config.removePossibleValue.replace('{value}', 'third')
    await editor.getByRole('button', { name: removeThirdLabel }).click()
    const stagedAlerts = editor.getByTestId('configuration-alerts')
    await expect(stagedAlerts).toContainText(en.config.possibleValueChangesStaged)
    await expectConfigurationAlertBelowHeader(editor)
    const editorScrollContainer = editor.locator('.overflow-y-auto').first()
    const scrollMetrics = await editorScrollContainer.evaluate((element) => ({
      scrollHeight: element.scrollHeight,
      clientHeight: element.clientHeight,
    }))
    expect(scrollMetrics.scrollHeight).toBeGreaterThan(scrollMetrics.clientHeight)
    const stagedAlertY = (await stagedAlerts.boundingBox())?.y
    await editorScrollContainer.evaluate((element) => {
      element.scrollTop = element.scrollHeight
    })
    await expect.poll(() => editorScrollContainer.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
    await expect.poll(async () => (await stagedAlerts.boundingBox())?.y).toBe(stagedAlertY)
    const descriptionInput = editor.getByRole('textbox', { name: en.common.description })
    await descriptionInput.focus()
    await expect
      .poll(async () => {
        const [alertBounds, inputBounds] = await Promise.all([stagedAlerts.boundingBox(), descriptionInput.boundingBox()])
        return (inputBounds?.y ?? 0) >= (alertBounds?.y ?? 0) + (alertBounds?.height ?? 0)
      })
      .toBe(true)
    await expect(page.getByRole('dialog')).toHaveCount(1)
    expect(state.configuration.possibleValues).toContain('third')
    await editor.getByRole('button', { name: en.common.cancel, exact: true }).click()
    expect(state.updateRequest).toBeNull()
    expect(state.configuration.possibleValues).toContain('third')
  })

  test('configuration editor stages possible value changes until saved', async ({ page }) => {
    const { state, row } = await setupGlobalConfigEditing(page, {
      possibleValues: ['second', 'third', editMultilineValue],
      defaultValues: [],
      value: [],
    })
    await row.getByRole('button', { name: en.config.editConfiguration.replace('{configId}', state.configuration.configId) }).click()
    const stagedEditor = page.getByRole('dialog').last()
    await stagedEditor.getByRole('button', { name: en.config.removePossibleValue.replace('{value}', 'third') }).click()
    const removeEditMultilineLabel = en.config.removePossibleValue.replace('{value}', editMultilineValue.replace(/\s+/g, ' '))
    const removeEditMultilineButton = stagedEditor.getByRole('button', { name: removeEditMultilineLabel })
    await removeEditMultilineButton.click()
    await expect(stagedEditor).toContainText(en.config.possibleValueChangesStaged)
    await expect(page.getByRole('dialog')).toHaveCount(1)
    expect(state.configuration.possibleValues).toContain(editMultilineValue)

    const newValueInput = stagedEditor.getByRole('textbox', { name: en.config.addPossibleValue })
    await newValueInput.fill('new-addition')
    await stagedEditor.getByRole('button', { name: en.config.addPossibleValue, exact: true }).click()
    await stagedEditor.getByRole('checkbox', { name: en.common.editable }).click()
    await expect(stagedEditor.getByRole('button', { name: en.config.removePossibleValue.replace('{value}', 'second') })).toHaveCount(0)
    await expect(newValueInput).toHaveCount(0)
    const secondDefault = stagedEditor.getByRole('checkbox', {
      name: en.config.defaultValueFor.replace('{value}', 'second'),
    })
    await expect(secondDefault).toBeVisible()
    await secondDefault.click()
    await expect(stagedEditor).toContainText(en.config.possibleValueChangesStaged)
    expect(state.configuration.possibleValues).toContain('third')
    expect(state.removalRequests).toHaveLength(0)

    await stagedEditor.getByRole('button', { name: en.common.save, exact: true }).click()
    await expect.poll(() => state.updateRequest).not.toBeNull()
    expect(state.updateRequest).toMatchObject({
      configId: 'general.editable',
      possibleValues: ['second', 'new-addition'],
      defaultValues: ['second'],
      editable: false,
    })
    expect(state.configuration.possibleValues).toEqual(['second', 'new-addition'])
    await expect(page.getByText(en.config.updateSuccess, { exact: true })).toBeVisible()
  })

  test('changing a configuration type requires confirmation and resets values', async ({ page }) => {
    const { state, row } = await setupGlobalConfigEditing(page, {
      possibleValues: ['second', 'new-addition'],
      defaultValues: ['second'],
      value: ['second'],
      editable: false,
    })
    await row.getByRole('button', { name: en.config.editConfiguration.replace('{configId}', state.configuration.configId) }).click()
    const typeEditor = page.getByRole('dialog').last()
    await typeEditor.getByRole('textbox', { name: en.common.description }).fill('Updated description')
    await typeEditor.getByText('Unicode', { exact: true }).click()
    await page.getByRole('option', { name: 'Bool', exact: true }).click()
    let confirmation = page.getByRole('dialog').last()
    await expect(confirmation).toContainText(en.config.typeChangeConfirm.replace('{configId}', state.configuration.configId))
    await confirmation.getByRole('button', { name: en.common.cancel }).click()
    await expect(typeEditor.getByText('second', { exact: true })).toBeVisible()

    // The hover-open menu may already be open after canceling; clicking its trigger would close it.
    const typeSelector = typeEditor.getByRole('button', { name: en.common.type })
    await typeSelector.hover()
    await expect(typeSelector).toHaveAttribute('aria-expanded', 'true')
    await page.getByRole('option', { name: 'Bool', exact: true }).click()
    confirmation = page.getByRole('dialog').last()
    const confirmTypeChange = confirmation.getByRole('button', { name: en.common.ok })
    await confirmTypeChange.focus()
    await page.keyboard.press('Enter')
    await typeEditor.getByRole('button', { name: en.common.save, exact: true }).click()
    await expect.poll(() => state.updateRequest).not.toBeNull()
    expect(state.updateRequest).toMatchObject({
      configId: 'general.editable',
      description: 'Updated description',
      type: 'BoolConfig',
      multiValue: false,
      defaultValues: ['false'],
      editable: false,
    })
    expect(state.updateRequest).not.toHaveProperty('possibleValues')
  })

  test('non-editable configuration values can be enabled and disabled in the editor', async ({ page }) => {
    const { state, panel } = await setupGlobalConfigEditing(page)
    const lockedRow = panel.locator('.param-tree-node').filter({ hasText: state.lockedConfiguration.configId }).last()
    const removeLockedLabel = en.config.removePossibleValue.replace('{value}', 'locked')
    await expect(lockedRow.getByRole('button', { name: removeLockedLabel })).toHaveCount(0)
    await lockedRow
      .getByRole('button', { name: en.config.editConfiguration.replace('{configId}', state.lockedConfiguration.configId) })
      .click()
    const lockedEditor = page.getByRole('dialog').last()
    await page.mouse.move(0, 0)
    await expect(lockedEditor.getByRole('button', { name: en.common.type })).toHaveAttribute('aria-expanded', 'false')
    const lockedEditable = lockedEditor.getByRole('checkbox', { name: en.common.editable })
    const lockedPossibleValueInput = lockedEditor.getByRole('textbox', { name: en.config.addPossibleValue })
    await expect(lockedEditor.getByRole('button', { name: removeLockedLabel })).toHaveCount(0)
    await expect(lockedPossibleValueInput).toHaveCount(0)
    await lockedEditable.click()
    await expect(lockedEditor.getByRole('button', { name: removeLockedLabel })).toBeVisible()
    await expect(lockedPossibleValueInput).toBeVisible()
    await lockedEditable.click()
    await expect(lockedEditor.getByRole('button', { name: removeLockedLabel })).toHaveCount(0)
    await expect(lockedPossibleValueInput).toHaveCount(0)
    const lockedDescription = lockedEditor.getByRole('textbox', { name: en.common.description })
    await lockedDescription.fill('Updated non-editable definition')
    await expect(lockedDescription).toHaveValue('Updated non-editable definition')
    await lockedEditor.getByRole('button', { name: en.common.save, exact: true }).click()
    await expect.poll(() => state.lockedUpdateRequest).not.toBeNull()
    expect(state.lockedUpdateRequest).toMatchObject({
      configId: 'general.locked',
      description: 'Updated non-editable definition',
      editable: false,
    })
  })

  test('global configuration deletion is confirmed and write actions are hidden without server access', async ({ page }) => {
    let serverWriteAccess = true
    let configExists = true
    const config = {
      configId: 'general.builtin',
      description: 'Built-in configuration',
      type: 'UnicodeConfig',
      possibleValues: ['allowed'],
      defaultValues: ['allowed'],
      value: ['allowed'],
      multiValue: true,
      editable: true,
    }
    const deletionRequests: string[] = []

    await page.route('**/addons/webgui/api/**', async (route) => {
      const pathname = new URL(route.request().url()).pathname
      let data: unknown = []
      if (pathname.endsWith('/user/opsiserver')) data = 'config.test.local'
      else if (pathname.endsWith('/user/configuration')) {
        data = {
          user: 'global-config-delete-test',
          configuration: { read_only: false, server_write_access: serverWriteAccess, client_creation: true },
        }
      } else if (pathname.endsWith('/opsidata/depots')) {
        data = [
          {
            id: 'config.test.local',
            depotId: 'config.test.local',
            type: 'OpsiConfigserver',
            description: 'Test depot',
          },
        ]
      } else if (/groups|icons/.test(pathname)) data = {}
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'X-Total-Count': String(Array.isArray(data) ? data.length : 1) },
        body: JSON.stringify(data),
      })
    })
    await page.route(
      (url) => url.pathname.endsWith('/opsidata/config') || url.pathname.endsWith('/opsidata/config/general.builtin'),
      async (route) => {
        const method = route.request().method()
        const pathname = new URL(route.request().url()).pathname
        if (method === 'GET' && pathname.endsWith('/opsidata/config')) {
          await route.fulfill({ json: { general: configExists ? [config] : [] } })
        } else if (method === 'DELETE' && pathname.endsWith('/opsidata/config/general.builtin')) {
          deletionRequests.push(pathname)
          configExists = false
          await route.fulfill({ json: "Config 'general.builtin' deleted." })
        } else {
          await route.continue()
        }
      },
    )

    await page.goto('/servers?filter=', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('servers-open-global-parameters-panel').click()
    const panel = page.getByTestId('detail-panel')
    const row = panel.locator('.param-tree-node').filter({ hasText: config.configId }).last()
    const deleteLabel = en.config.deleteConfiguration.replace('{configId}', config.configId)
    const deleteButton = row.getByRole('button', { name: deleteLabel })
    const copyLabel = `${en.common.copy} ${config.configId}`
    const copyButton = row.getByRole('button', { name: copyLabel, exact: true })
    const descriptionButton = row.getByRole('button', { name: config.description, exact: true })
    const editLabel = en.config.editConfiguration.replace('{configId}', config.configId)
    const editButton = row.getByRole('button', { name: editLabel, exact: true })
    await expect
      .poll(() =>
        deleteButton.evaluate((button, configId) => button.parentElement?.parentElement?.textContent?.includes(configId), config.configId),
      )
      .toBe(true)
    await expect
      .poll(() =>
        deleteButton.evaluate(
          (button, copyName) =>
            Array.from(button.parentElement?.querySelectorAll('button') ?? []).some(
              (sibling) => sibling.getAttribute('aria-label') === copyName,
            ),
          copyLabel,
        ),
      )
      .toBe(true)
    expect(
      await editButton.evaluate(
        (button, configId) => button.parentElement?.parentElement?.textContent?.includes(configId),
        config.configId,
      ),
    ).toBe(true)
    expect(await editButton.getAttribute('class')).toBe(await copyButton.getAttribute('class'))
    expect(await editButton.getAttribute('class')).toBe(await descriptionButton.getAttribute('class'))
    const deleteButtonClass = await deleteButton.getAttribute('class')
    expect(deleteButtonClass).toContain('h-5!')
    expect(deleteButtonClass).toContain('min-h-5!')
    expect(deleteButtonClass).toContain('px-1!')
    expect(deleteButtonClass).toContain('text-(--color-error-soft-text)')

    await deleteButton.click()
    let confirmation = page.getByRole('dialog').last()
    await expect(confirmation).toContainText(en.config.deleteConfigurationConfirm.replace('{configId}', config.configId))
    await confirmation.getByRole('button', { name: en.common.cancel }).click()
    expect(deletionRequests).toHaveLength(0)
    await expect(row).toBeVisible()

    await deleteButton.click()
    confirmation = page.getByRole('dialog').last()
    const confirmDeletion = confirmation.getByRole('button', { name: en.common.delete })
    await confirmDeletion.focus()
    await page.keyboard.press('Enter')
    await expect.poll(() => deletionRequests).toEqual(['/addons/webgui/api/opsidata/config/general.builtin'])
    await expect(panel.getByText(en.common.noData, { exact: true })).toBeVisible()

    configExists = true
    serverWriteAccess = false
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.getByTestId('servers-open-global-parameters-panel').click()
    const readonlyRow = page.getByTestId('detail-panel').locator('.param-tree-node').filter({ hasText: config.configId }).last()
    await expect(readonlyRow.getByRole('button', { name: deleteLabel })).toHaveCount(0)
    await expect(readonlyRow.getByRole('button', { name: en.config.editConfiguration.replace('{configId}', config.configId) })).toHaveCount(
      0,
    )
    await expect(readonlyRow.getByRole('button', { name: en.common.value, exact: true })).toBeDisabled()
    await expect(page.getByRole('button', { name: en.config.removePossibleValue.replace('{value}', 'allowed') })).toHaveCount(0)
  })

  test('multiline possible-value removal confirmation shows a quoted one-line preview', async ({ page }) => {
    const configId = 'general.multiline'
    const multilineValue = 'This first line is shown as a concise preview.\nThis second line must not be shown in confirmation.'
    const config = {
      configId,
      description: 'Multiline option',
      type: 'UnicodeConfig',
      possibleValues: [multilineValue],
      defaultValues: [multilineValue],
      value: multilineValue,
      multiValue: false,
      editable: true,
    }

    await page.route('**/addons/webgui/api/**', async (route) => {
      const pathname = new URL(route.request().url()).pathname
      let data: unknown = []
      if (pathname.endsWith('/user/opsiserver')) data = 'config.test.local'
      else if (pathname.endsWith('/user/configuration')) {
        data = {
          user: 'multiline-config-test',
          configuration: { read_only: false, server_write_access: true, client_creation: true },
        }
      } else if (pathname.endsWith('/opsidata/depots')) {
        data = [
          {
            id: 'config.test.local',
            depotId: 'config.test.local',
            type: 'OpsiConfigserver',
            description: 'Test depot',
          },
        ]
      } else if (/groups|icons/.test(pathname)) data = {}
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'X-Total-Count': String(Array.isArray(data) ? data.length : 1) },
        body: JSON.stringify(data),
      })
    })
    await page.route(
      (url) => url.pathname.endsWith('/opsidata/config') || url.pathname.endsWith(`/opsidata/config/${configId}`),
      async (route) => {
        if (route.request().method() === 'GET') {
          await route.fulfill({ json: { general: [config] } })
        } else {
          await route.continue()
        }
      },
    )

    await page.goto('/servers?filter=', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('servers-open-global-parameters-panel').click()
    const row = page.getByTestId('detail-panel').locator('.param-tree-node').filter({ hasText: configId }).last()
    await row.getByRole('button', { name: en.config.editConfiguration.replace('{configId}', configId), exact: true }).click()
    const editor = page.getByRole('dialog').last()
    await editor.getByRole('button', { name: en.config.removePossibleValue.replace('{value}', multilineValue), exact: true }).click()

    await expect(editor).toContainText(en.config.possibleValueChangesStaged)
    await expect(page.getByRole('dialog')).toHaveCount(1)
    const dialogText = await editor.innerText()
    expect(dialogText).not.toContain(multilineValue)
    expect(dialogText).not.toContain('This second line must not be shown in confirmation.')
    await editor.getByRole('button', { name: en.common.cancel, exact: true }).click()
    expect(config.possibleValues).toEqual([multilineValue])
  })

  test('multiline configuration members are added through a dialog and remain distinct', async ({ page, baseURL }) => {
    let submittedValues: unknown
    const longPossibleValue = 'very-long-possible-value-without-breaks-'.repeat(5)
    const longPossibleValuePreview = `${longPossibleValue.slice(0, 79)}…`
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
            {
              configId: 'general.longSingle',
              description: '',
              type: 'UnicodeConfig',
              defaultValues: ['initial'],
              possibleValues: ['initial', longPossibleValue],
              multiValue: false,
              editable: true,
              objects: {},
            },
            {
              configId: 'general.longReadOnlySingle',
              description: '',
              type: 'UnicodeConfig',
              defaultValues: ['initial'],
              possibleValues: ['initial', longPossibleValue],
              multiValue: false,
              editable: false,
              objects: {},
            },
            {
              configId: 'general.longMulti',
              description: '',
              type: 'UnicodeConfig',
              defaultValues: ['initial'],
              possibleValues: ['initial', longPossibleValue],
              multiValue: true,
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

    await page.goto('/servers?filter=', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('row', { name: /config\.test\.local/ })).toBeVisible()
    await page.getByTestId('servers-open-global-parameters-panel').click()
    const panel = page.getByTestId('detail-panel')
    await expect(panel).toBeVisible()

    const longValueRow = panel.getByText('general.longSingle', { exact: true }).locator('..').locator('..')
    const longValuePicker = longValueRow.getByRole('button', { name: en.common.value, exact: true })
    await expect(longValuePicker).toHaveAttribute('aria-description', 'initial')
    await longValuePicker.click()
    const longValueOption = page.getByRole('button', { name: longPossibleValue, exact: true })
    const longValueOptionLabel = longValueOption.locator('[title]')
    await expect(longValueOptionLabel).toHaveAttribute('title', longPossibleValue)
    await expect(longValueOptionLabel).toHaveText(longPossibleValuePreview)
    const editableMenuWidth = await page
      .locator('[data-slot="content"]')
      .filter({ has: longValueOption })
      .evaluate((element) => {
        return element.getBoundingClientRect().width
      })
    expect(editableMenuWidth).toBeLessThanOrEqual((await longValuePicker.evaluate((element) => element.getBoundingClientRect().width)) + 1)
    await longValueOption.click()
    const selectedValueLabel = longValuePicker.locator('[title]')
    await expect(selectedValueLabel).toHaveAttribute('title', longPossibleValue)
    await expect(selectedValueLabel).toHaveText(longPossibleValuePreview)
    await expect(longValuePicker).toHaveAttribute('aria-description', longPossibleValue)
    const selectedValueLayout = await Promise.all([
      longValuePicker.evaluate((element) => element.getBoundingClientRect()),
      longValueRow.evaluate((element) => element.getBoundingClientRect()),
    ])
    expect(selectedValueLayout[0].right).toBeLessThanOrEqual(selectedValueLayout[1].right)
    const optionRow = longValueOption.locator('xpath=..')
    const optionList = longValueOption.locator('xpath=../..')
    const optionLayout = await Promise.all([
      optionRow.evaluate((element) => ({
        width: element.getBoundingClientRect().width,
        selected: element.classList.contains('bg-(--color-primary-soft-bg)'),
      })),
      optionList.evaluate((element) => ({ width: element.clientWidth, scrollWidth: element.scrollWidth })),
    ])
    expect(Math.abs(optionLayout[0].width - optionLayout[1].width)).toBeLessThan(1)
    expect(optionLayout[1].scrollWidth).toBeLessThanOrEqual(optionLayout[1].width)
    expect(optionLayout[0].selected).toBe(true)
    await page.keyboard.press('Escape')

    const readOnlyValueRow = panel.getByText('general.longReadOnlySingle', { exact: true }).locator('..').locator('..')
    const readOnlyValuePicker = readOnlyValueRow.getByRole('button', { name: en.common.value, exact: true })
    await expect(readOnlyValuePicker).toHaveAttribute('aria-description', 'initial')
    await readOnlyValuePicker.click()
    const readOnlyOption = page.getByRole('option', { name: longPossibleValue, exact: true })
    const readOnlyOptionLabel = readOnlyOption.locator('[title]')
    await expect(readOnlyOptionLabel).toHaveAttribute('title', longPossibleValue)
    await expect(readOnlyOptionLabel).toHaveText(longPossibleValuePreview)
    const readOnlyOptionLayout = await Promise.all([
      readOnlyOption.evaluate((element) => element.getBoundingClientRect().width),
      page
        .locator('[data-slot="content"]')
        .filter({ has: readOnlyOption })
        .evaluate((element) => ({
          width: element.clientWidth,
          outerWidth: element.getBoundingClientRect().width,
          scrollWidth: element.scrollWidth,
        })),
    ])
    expect(readOnlyOptionLayout[0]).toBeLessThanOrEqual(readOnlyOptionLayout[1].width)
    expect(readOnlyOptionLayout[1].scrollWidth).toBeLessThanOrEqual(readOnlyOptionLayout[1].width)
    expect(readOnlyOptionLayout[1].outerWidth).toBeLessThanOrEqual(
      (await readOnlyValuePicker.evaluate((element) => element.getBoundingClientRect().width)) + 1,
    )
    await readOnlyOption.click()
    await expect(readOnlyValuePicker).toHaveAttribute('title', longPossibleValue)
    await expect(readOnlyValuePicker).toContainText(longPossibleValuePreview)
    await expect(readOnlyValuePicker).toHaveAttribute('aria-description', longPossibleValue)
    const readOnlyPickerLayout = await Promise.all([
      readOnlyValuePicker.evaluate((element) => element.getBoundingClientRect()),
      readOnlyValueRow.evaluate((element) => element.getBoundingClientRect()),
    ])
    expect(readOnlyPickerLayout[0].right).toBeLessThanOrEqual(readOnlyPickerLayout[1].right)
    await readOnlyValuePicker.click()
    await expect(readOnlyOption).toHaveAttribute('data-state', 'checked')
    const selectedReadOnlyLayout = await readOnlyOption.evaluate((element) => {
      const parent = element.parentElement
      if (!parent) throw new Error('Selected option has no parent')
      const parentStyle = getComputedStyle(parent)
      const probe = document.createElement('span')
      probe.style.backgroundColor = 'var(--color-primary-soft-bg)'
      element.append(probe)
      const selectedColor = getComputedStyle(probe).backgroundColor
      probe.remove()
      return {
        width: element.getBoundingClientRect().width,
        availableWidth: parent.getBoundingClientRect().width - parseFloat(parentStyle.paddingLeft) - parseFloat(parentStyle.paddingRight),
        background: getComputedStyle(element).backgroundColor,
        selectedColor,
      }
    })
    expect(Math.abs(selectedReadOnlyLayout.width - selectedReadOnlyLayout.availableWidth)).toBeLessThan(1)
    expect(selectedReadOnlyLayout.background).toBe(selectedReadOnlyLayout.selectedColor)
    await page.keyboard.press('Escape')

    const longMultiValueRow = panel.getByText('general.longMulti', { exact: true }).locator('..').locator('..')
    const longMultiValuePicker = longMultiValueRow.getByRole('button', { name: en.common.value, exact: true })
    await expect(longMultiValuePicker).toHaveAttribute('aria-description', 'initial')
    await longMultiValuePicker.click()
    const longMultiOption = page.getByRole('button', { name: longPossibleValue, exact: true })
    await expect(longMultiOption).toHaveAttribute('aria-pressed', 'false')
    const multiMenuWidth = await page
      .locator('[data-slot="content"]')
      .filter({ has: longMultiOption })
      .evaluate((element) => {
        return element.getBoundingClientRect().width
      })
    expect(multiMenuWidth).toBeLessThanOrEqual(
      (await longMultiValuePicker.evaluate((element) => element.getBoundingClientRect().width)) + 1,
    )
    const longMultiOptionLabel = longMultiOption.locator('[title]')
    await expect(longMultiOptionLabel).toHaveAttribute('title', longPossibleValue)
    await expect(longMultiOptionLabel).toHaveText(longPossibleValuePreview)
    const longMultiLabelLayout = await longMultiOptionLabel.evaluate((element) => ({
      width: element.clientWidth,
      scrollWidth: element.scrollWidth,
      textOverflow: getComputedStyle(element).textOverflow,
    }))
    expect(longMultiLabelLayout.scrollWidth).toBeGreaterThan(longMultiLabelLayout.width)
    expect(longMultiLabelLayout.textOverflow).toBe('ellipsis')
    await longMultiOption.click()
    await expect(longMultiOption).toHaveAttribute('aria-pressed', 'true')
    const longMultiValueChip = longMultiValuePicker.locator('[title]').filter({ hasText: longPossibleValuePreview })
    await expect(longMultiValueChip).toHaveAttribute('title', longPossibleValue)
    await expect(longMultiValuePicker).toHaveAttribute('aria-description', `initial, ${longPossibleValue}`)
    const longMultiPickerLayout = await Promise.all([
      longMultiValuePicker.evaluate((element) => element.getBoundingClientRect()),
      longMultiValueRow.evaluate((element) => element.getBoundingClientRect()),
    ])
    // Firefox reports sub-pixel fractions for identical edges.
    expect(longMultiPickerLayout[0].right - longMultiPickerLayout[1].right).toBeLessThan(1)
    const longMultiOptionRow = longMultiOption.locator('xpath=..')
    const longMultiOptionList = longMultiOption.locator('xpath=../..')
    const longMultiOptionLayout = await Promise.all([
      longMultiOptionRow.evaluate((element) => ({
        width: element.getBoundingClientRect().width,
        selected: element.classList.contains('bg-(--color-primary-soft-bg)'),
      })),
      longMultiOptionList.evaluate((element) => ({ width: element.clientWidth, scrollWidth: element.scrollWidth })),
    ])
    expect(Math.abs(longMultiOptionLayout[0].width - longMultiOptionLayout[1].width)).toBeLessThan(1)
    expect(longMultiOptionLayout[1].scrollWidth).toBeLessThanOrEqual(longMultiOptionLayout[1].width)
    expect(longMultiOptionLayout[0].selected).toBe(true)
    await page.keyboard.press('Escape')

    const multiValueRow = panel.getByText('general.multilineMulti', { exact: true }).locator('..').locator('..')
    const multiValuePicker = multiValueRow.getByRole('button', { name: en.common.value, exact: true })
    await multiValuePicker.click()
    const multiValueSearch = page
      .getByRole('dialog', { name: en.common.value })
      .getByRole('textbox', { name: en.common.filter, exact: true })
    const multiValueAddRow = multiValueSearch.locator('xpath=ancestor::div[contains(@class, "sticky")]')
    const multiValueAddButton = multiValueAddRow.getByRole('button', { name: en.config.addMultilineValue, exact: true })
    const customValueAddButton = multiValueAddRow.getByRole('button', { name: en.common.add, exact: true })
    await multiValueSearch.fill('custom-entry')
    await multiValueSearch.press('Enter')
    await expect(multiValuePicker).toContainText('custom-entry')
    const deselectAllValues = page.getByRole('button', { name: en.config.deselectAllValues, exact: true })
    await expect(deselectAllValues).toBeVisible()
    await deselectAllValues.click()
    await expect(multiValuePicker).not.toContainText('custom-entry')
    await expect(multiValuePicker).not.toContainText('first...')
    await expect(multiValuePicker).not.toContainText('second')
    await expect(deselectAllValues).toHaveCount(0)

    const firstValueOption = page.getByRole('button', { name: 'first\nline', exact: true })
    const secondValueOption = page.getByRole('button', { name: 'second', exact: true })
    await expect(firstValueOption.locator('[title]')).toHaveAttribute('title', 'first\nline')
    await expect(firstValueOption.locator('[title]')).toHaveText('first…')
    await expect(firstValueOption).toHaveAttribute('aria-pressed', 'false')
    await expect(secondValueOption).toHaveAttribute('aria-pressed', 'false')
    await firstValueOption.click()
    await secondValueOption.click()

    await multiValueSearch.fill('custom-entry')
    await multiValueSearch.press('Enter')
    await expect(multiValuePicker).toContainText('custom-entry')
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
        { configId: 'general.longSingle', value: longPossibleValue },
        { configId: 'general.longReadOnlySingle', value: longPossibleValue },
        { configId: 'general.longMulti', value: ['initial', longPossibleValue] },
        { configId: 'general.multilineMulti', value: ['first\nline', 'third\nfourth'] },
        { configId: 'general.multilineFreeformMulti', value: ['updated\nfree', 'free\nentry'] },
        { configId: 'general.multilineSingle', value: '  single\nvalue  ' },
      ])
  })

  for (const [locale, messages] of Object.entries({ en, de, fr })) {
    test(`configuration creation controls and guidance are translated in ${locale}`, async ({ page, baseURL }) => {
      await page.context().addCookies([{ name: 'opsi-webgui-user-locale', value: locale, url: baseURL! }])
      await page.goto('/servers', { waitUntil: 'domcontentloaded' })
      await page.getByRole('button', { name: messages.config.create, exact: true }).click()
      const dialog = page.getByRole('dialog')
      await expect(dialog.getByRole('heading', { name: messages.config.create })).toBeVisible()
      for (const textInput of await dialog.getByRole('textbox').all()) {
        await expect(textInput).not.toHaveAttribute('placeholder')
      }
      const configIdInput = dialog.getByRole('textbox', { name: messages.config.id, exact: true })
      await expect(configIdInput).toBeVisible()
      await expect(configIdInput).not.toHaveAttribute('placeholder')
      await expect(dialog.getByText(messages.config.idHelp, { exact: true })).toHaveCount(0)
      await expect(
        dialog.getByRole('textbox', {
          name: `${messages.common.description} (${messages.common.optional})`,
          exact: true,
        }),
      ).toBeVisible()
      await expect(dialog.getByRole('checkbox', { name: messages.config.multiValue })).toBeVisible()
      await expect(dialog.getByText(messages.common.values, { exact: true })).toBeVisible()
      await expect(dialog.getByText(`(${messages.common.optional})`, { exact: true })).toBeVisible()
      const defaultSelectionHint = dialog.getByText(messages.config.defaultSelectionHint, { exact: true })
      await expect(defaultSelectionHint).toBeVisible()
      const noDefault = dialog.getByRole('radio', { name: messages.config.noDefault, exact: true })
      await expect(noDefault).toBeChecked()
      const valuesHelp = dialog.getByRole('button', { name: messages.config.valuesHelp, exact: true })
      await valuesHelp.hover()
      await expect(page.getByRole('tooltip', { name: messages.config.valuesHelp, exact: true })).toBeVisible()
      await expect(dialog.getByText(messages.common.default, { exact: true })).toHaveCount(0)

      const possibleValueInput = dialog.getByRole('textbox', {
        name: messages.config.addPossibleValue,
        exact: true,
      })
      await expect(possibleValueInput).not.toHaveAttribute('placeholder')
      await expect(valuesHelp).toBeVisible()
      await possibleValueInput.fill('first')
      await dialog.getByRole('button', { name: messages.config.addPossibleValue, exact: true }).click()
      await expect(noDefault).toBeChecked()
      await expect(defaultSelectionHint).toBeVisible()
      await expect(valuesHelp).toBeVisible()
      await possibleValueInput.fill('second')
      await dialog.getByRole('button', { name: messages.config.addPossibleValue, exact: true }).click()
      await dialog.getByRole('checkbox', { name: messages.config.multiValue }).click()
      const firstDefault = dialog.getByRole('checkbox', {
        name: messages.config.defaultValueFor.replace('{value}', 'first'),
      })
      await firstDefault.click()
      const noDefaults = dialog.getByRole('radio', { name: messages.config.noDefaults, exact: true })
      await expect(noDefaults).toHaveCount(0)
      const clearDefaults = dialog.getByRole('button', { name: messages.common.clearSelection, exact: true })
      await clearDefaults.click()
      await expect(firstDefault).not.toBeChecked()
      await expect(clearDefaults).toHaveCount(0)
      await firstDefault.click()
      await dialog.getByRole('checkbox', { name: messages.config.defaultValueFor.replace('{value}', 'second') }).click()
      await dialog.getByRole('checkbox', { name: messages.config.multiValue }).click()
      await expect(dialog.getByText(messages.config.resolveDefaultsBeforeSingleValue)).toHaveCount(0)
      await expect(dialog.getByRole('checkbox', { name: messages.config.multiValue })).not.toBeChecked()
      await expect(
        dialog
          .getByRole('region', { name: messages.config.possibleValueContent.replace('{value}', 'first') })
          .locator('..')
          .getByRole('radio'),
      ).toBeChecked()
    })

    test(`servers navigation translates all labels in ${locale}`, async ({ page, baseURL }) => {
      await page.context().addCookies([{ name: 'opsi-webgui-user-locale', value: locale, url: baseURL! }])
      await page.goto('/servers', { waitUntil: 'domcontentloaded' })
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
    await page.goto('/products', { waitUntil: 'domcontentloaded' })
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
    await page.goto('/servers', { waitUntil: 'domcontentloaded' })
    await waitForTable(page)
    const serverId = await page.locator('tr[id^="servers-row-"]').first().getAttribute('id')
    expect(serverId).toBeTruthy()
    const id = serverId!.replace('servers-row-', '')
    const filter = 'server-panel-no-matching-row'
    await page.goto(`/servers?filter=${filter}`, { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main table')).toBeVisible()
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
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(panel, 'The deep-linked server panel must be restored after reload').toBeVisible({ timeout: 30000 })
    expect(await context()).toEqual(before)
    await panel.getByRole('button', { name: /^(close|schließen|fermer|back|zurück|retour)$/i }).click()
    await expect(panel).toBeHidden()
    await expect(page).toHaveURL(new RegExp(`filter=${filter}`))
    await page.goto(`/servers?filter=${filter}&view=panel&server=missing-server.invalid`, { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main table')).toBeVisible()
    await expect(panel).toBeHidden()
    expect(await context()).toEqual(before)
  })

  test('servers configuration defaults remain available in a panel', async ({ page }) => {
    await page.goto('/servers?filter=', { waitUntil: 'domcontentloaded' })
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
    await page.reload({ waitUntil: 'domcontentloaded' })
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
    await page.goto('/servers', { waitUntil: 'domcontentloaded' })
    await waitForTable(page)
    const rowId = await page.locator('tr[id^="servers-row-"]').first().getAttribute('id')
    const id = rowId!.replace('servers-row-', '')
    const writes: unknown[] = []
    await page.route('**/opsidata/servers?**', async (route) => {
      await route.fulfill({ json: [{ id, description: 'Original description' }] })
    })
    await page.route(`**/opsidata/servers/${id}`, async (route) => {
      if (route.request().method() !== 'PUT') return route.continue()
      writes.push(route.request().postDataJSON())
      await route.fulfill({ json: {} })
    })
    const serverResponse = page.waitForResponse((response) => {
      const url = new URL(response.url())
      return url.pathname.endsWith('/opsidata/servers') && url.searchParams.get('servers') === `[${id}]`
    })
    await page
      .locator(`tr[id="servers-row-${id}"]`)
      .getByRole('button', { name: /configuration|konfiguration/i })
      .click()
    const response = await serverResponse
    expect(response.ok()).toBe(true)
    await expect(page).toHaveURL(/\/servers\?/)
    const panel = page.getByTestId('detail-panel')
    await expect(panel).toBeVisible()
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
    await page.goto('/servers', { waitUntil: 'domcontentloaded' })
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
    const lookupResponse = page.waitForResponse((response) => {
      const url = new URL(response.url())
      return url.pathname.endsWith('/opsidata/depots') && url.searchParams.get('filterQuery') === JSON.stringify({ id: [id] })
    })
    releaseLookup!()
    const response = await lookupResponse
    expect(response.ok()).toBe(true)
    expect(await response.finished()).toBeNull()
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
          captureTestId: 'servers-create-configuration',
        },
        // New-config / add-config dialog
        {
          name: 'opsi-webgui-servers-new-config-dialog',
          captureSelector: '[role="dialog"]',
          before: async (p) => {
            await p.getByTestId('servers-create-configuration').click()
            await expect(p.getByRole('dialog')).toBeVisible()
          },
          after: async (p) => {
            await p.keyboard.press('Escape')
            await expect(p.getByRole('dialog')).toBeHidden()
          },
        },
      ],
    })
  })
})
