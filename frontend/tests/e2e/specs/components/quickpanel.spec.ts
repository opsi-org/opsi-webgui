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
import { ensureQuickPanelOpen, seedClientSelection, waitForTable } from '../../utils/ui'
import type { Page } from '@playwright/test'

/** Quick-panel visual/a11y coverage and client/product quick-action checks. */

async function openQuickPanelTab(page: Page, tabIndex: number, contentTestId: string): Promise<void> {
  await ensureQuickPanelOpen(page)
  const tab = page.getByTestId('quickpanel').getByRole('tab').nth(tabIndex)
  await expect(tab).toBeVisible()
  await tab.click()
  await expect(tab).toHaveAttribute('data-state', 'active')
  await expect(page.getByTestId(contentTestId)).toBeVisible()
}

async function selectFirstClientForQuickActions(page: Page): Promise<void> {
  const firstRow = page.locator('tr[id^="clients-row-"]').first()
  await expect(firstRow).toBeVisible({ timeout: 30000 })

  const checkbox = firstRow.locator('[role="checkbox"], input[type="checkbox"]').first()
  if (await checkbox.isVisible().catch(() => false)) {
    const ariaChecked = (await checkbox.getAttribute('aria-checked')) === 'true'
    const nativeChecked = await checkbox.isChecked().catch(() => false)
    if (!ariaChecked && !nativeChecked) {
      await checkbox.click()
    }
  } else {
    await firstRow.click()
  }
}

async function prepareClientQuickActions(page: Page): Promise<void> {
  await selectFirstClientForQuickActions(page)
  await openQuickPanelTab(page, 0, 'quickpanel-tab-overview')
}

async function openClientQuickActionsMenu(page: Page) {
  await prepareClientQuickActions(page)
  const trigger = page.getByTestId('quickpanel-client-actions').locator('button').first()
  await expect(trigger).toBeVisible({ timeout: 10000 })
  await expect(trigger).toBeEnabled({ timeout: 10000 })
  const menuItems = page.getByRole('option')
  if (
    !(await menuItems
      .first()
      .isVisible()
      .catch(() => false))
  ) {
    await trigger.click()
  }
  await expect(menuItems.first()).toBeVisible({ timeout: 10000 })
  return menuItems
}

async function openClientQuickActionDialog(page: Page, actionName: RegExp): Promise<void> {
  const menuItems = await openClientQuickActionsMenu(page)
  const action = menuItems.filter({ hasText: actionName }).first()
  await expect(action).toBeVisible({ timeout: 10000 })
  await action.click()
  await page.waitForTimeout(400)
  await expect(page.locator('[role="dialog"]').first()).toBeVisible({ timeout: 5000 })
}

async function openInlineClientQuickActionDialog(page: Page, actionName: RegExp): Promise<void> {
  await page.getByTestId('client-quick-actions-trigger-inline').first().click()
  await page.getByRole('option', { name: actionName }).first().click()
  await expect(page.getByRole('dialog').last()).toBeVisible()
}

async function submitPreviewDeployment(page: Page, keepOpen = false): Promise<void> {
  await openClientQuickActionDialog(page, /deploy|agent/i)
  const confirmation = page.getByRole('dialog').filter({ has: page.locator('input[type="password"]') })
  await confirmation.getByRole('textbox').first().fill('preview-user')
  await confirmation.locator('input[type="password"]').fill('preview-password')
  await confirmation.getByRole('button', { name: /deploy|bereitstellen|déployer/i }).click()
  await expect(confirmation).toBeHidden()
  await expect(
    page.getByRole('dialog', { name: /^(Client agent deployment|Client-Agent-Bereitstellung|Déploiement de l'agent client)$/ }),
  ).toBeVisible()
  if (!keepOpen) await closeQuickActionDialog(page)
}

async function openDeploymentResult(page: Page, index = 0): Promise<void> {
  await page.getByTestId('results-toggle').click()
  await page.getByTestId('deployment-summary').nth(index).click()
}

async function closeQuickActionDialog(page: Page): Promise<void> {
  const dialog = page.getByRole('dialog')
  if (await dialog.isVisible()) {
    await dialog
      .getByRole('button', { name: /^(Close|Schließen|Fermer|Move to background|In den Hintergrund|Mettre en arrière-plan)$/, exact: true })
      .last()
      .click()
    await expect(dialog).toBeHidden()
  }
}

function clientQuickActionDialogShot(name: string, actionName: RegExp) {
  return {
    name,
    captureSelector: '[role="dialog"]',
    before: async (page: Page) => openClientQuickActionDialog(page, actionName),
    after: closeQuickActionDialog,
  }
}

async function mockClientActionResponse(page: Page): Promise<void> {
  await page.unroute('**/opsidata/clients/action')
  await page.route('**/opsidata/clients/action', async (route) => {
    const payload = route.request().postDataJSON() as { demoMode?: boolean } | null
    const body = payload?.demoMode
      ? {
          'test-client-01.example.test': [
            {
              productId: 'opsi-client-agent',
              productVersion: '4.3.0.0',
              packageVersion: '1',
              installationStatus: 'installed',
              actionRequest: 'setup',
            },
          ],
        }
      : {}
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(body),
    })
  })
}

async function openProductQuickActions(page: Page, preview = false): Promise<void> {
  await closeQuickActionDialog(page)
  await selectFirstClientForQuickActions(page)
  await ensureQuickPanelOpen(page)

  const trigger = page.getByTestId('quickpanel-product-actions').locator('button').first()
  await expect(trigger).toBeVisible({ timeout: 10000 })
  await expect(trigger).toBeEnabled({ timeout: 10000 })
  await trigger.click()
  await expect(page.locator('[role="dialog"]').first()).toBeVisible({ timeout: 5000 })
  if (!preview) return

  const statusCombo = page.getByTestId('product-quick-actions-installation-status')
  await statusCombo.click()
  await page.getByRole('option', { name: 'installed', exact: true }).click()

  const actionCombo = page.getByTestId('product-quick-actions-action-request')
  await actionCombo.click()
  await page.getByRole('option', { name: /^setup$/i }).click()

  const previewButton = page.getByTestId('product-quick-actions-preview-refresh')
  await expect(previewButton).toBeEnabled({ timeout: 30000 })
  await previewButton.click()
  await expect(page.getByTestId('product-quick-actions-preview-table')).toBeVisible({ timeout: 30000 })
}

async function reopenClientQuickActionsMenu(page: Page): Promise<void> {
  await closeQuickActionDialog(page)
  const trigger = page.getByTestId('quickpanel-client-actions').locator('button').first()
  await expect(trigger).toBeVisible({ timeout: 10000 })
  const menuItem = page.getByRole('option').first()
  if (!(await menuItem.isVisible().catch(() => false))) {
    await trigger.click()
  }
  await expect(menuItem).toBeVisible({ timeout: 10000 })
}

test.describe('Quick Panel - tabs', () => {
  test('quickpanel overview tab', async ({ page }) => {
    test.setTimeout(process.env.CI_PIPELINE_SOURCE === 'schedule' ? 480_000 : 180_000)
    await runUITest(page, {
      name: 'quickpanel-tab-overview',
      route: '/clients',
      waitAfterNav: 0,
      functional: async (p) => {
        await waitForTable(p)
        // Select a client row so the overview has something to show
        const firstRow = p.locator('table tbody tr').first()
        if (await firstRow.isVisible().catch(() => false)) {
          await firstRow.click()
          await p.waitForTimeout(400)
        }
        await openQuickPanelTab(p, 0, 'quickpanel-tab-overview')
        await expect(p.getByTestId('quickpanel')).toBeVisible({ timeout: 5000 })
        await expect(p.getByTestId('quickpanel-tab-overview')).toBeVisible()
        const selectionHeading = p.getByTestId('quickpanel-selection-section').locator('div.font-heading')
        const actionsHeading = p.getByTestId('quickpanel-quick-actions-section').locator('div.font-heading')
        await expect(selectionHeading).toHaveCSS('font-weight', '600')
        await expect(selectionHeading).toHaveCSS('text-transform', 'none')
        await expect(actionsHeading).toHaveCSS('font-weight', '600')
        await expect(actionsHeading).toHaveCSS('text-transform', 'none')
      },
      checkpoints: [
        {
          name: 'quickpanel-tab-clients',
          run: async (p) => {
            await waitForTable(p)
            await openQuickPanelTab(p, 2, 'quickpanel-tab-clients')
            await expect(p.getByTestId('quickpanel-tab-clients')).toBeVisible()
          },
          reset: async (p) => openQuickPanelTab(p, 0, 'quickpanel-tab-overview'),
        },
      ],
      vrMask: ['[data-testid="session-timer"]'],
    })
  })

  test('quickpanel servers tab', async ({ page }) => {
    await runUITest(page, {
      name: 'quickpanel-tab-servers',
      route: '/servers',
      waitAfterNav: 4000,
      functional: async (p) => {
        await openQuickPanelTab(p, 1, 'quickpanel-tab-servers')
        await expect(p.getByTestId('quickpanel-tab-servers')).toBeVisible()
        // Server list should render
        await expect(p.getByTestId('quickpanel-tab-servers').locator('[class*="item"], [role="listitem"], li').first()).toBeVisible({
          timeout: 8000,
        })
      },
      vrMask: ['[data-testid="session-timer"]'],
    })
  })

  test('quickpanel products tab', async ({ page }) => {
    await runUITest(page, {
      name: 'quickpanel-tab-products',
      route: '/products/LocalbootProduct',
      waitAfterNav: 5000,
      functional: async (p) => {
        await openQuickPanelTab(p, 3, 'quickpanel-tab-products')
        await expect(p.getByTestId('quickpanel-tab-products')).toBeVisible()
      },
      vrMask: ['[data-testid="session-timer"]'],
    })
  })
})

test.describe('Quick Actions', () => {
  test('rename form requires a domain without a required marker', async ({ page }) => {
    await page.goto('/clients')
    await page.getByTestId('client-quick-actions-trigger-inline').first().click()
    await page.getByRole('option', { name: /^(Rename|Umbenennen|Renommer)$/ }).click()

    const dialog = page.getByRole('dialog').last()
    const hostname = dialog.getByRole('textbox', {
      name: /^(Hostname \(without domain\)|Hostname \(ohne Domain\)|Nom d.hôte \(sans domaine\))$/i,
    })
    const domain = dialog.getByRole('textbox', { name: /^(Domain|Domaine)$/i })
    const rename = dialog.getByRole('button', { name: /^(Rename|Umbenennen|Renommer)$/i })

    await expect(hostname).toHaveAttribute('required', '')
    await expect(domain).toHaveAttribute('required', '')
    await expect(rename).toBeDisabled()

    for (const width of [1552, 375]) {
      await page.setViewportSize({ width, height: 920 })
      const hostnameBox = await hostname.boundingBox()
      const domainBox = await domain.boundingBox()
      expect(hostnameBox).not.toBeNull()
      expect(domainBox).not.toBeNull()
      expect(hostnameBox!.y + hostnameBox!.height).toBeLessThanOrEqual(domainBox!.y)
    }

    await hostname.fill('rename-domain-required')
    await domain.focus()
    await domain.press('Control+A')
    await domain.press('Backspace')
    await expect(dialog).toContainText(/Domain is required|Domain ist erforderlich|Le domaine est requis/i)
    await expect(rename).toBeDisabled()
    await domain.press('Control+Enter')
    await expect(dialog).toBeVisible()
  })

  for (const inline of [true, false]) {
    test(`timer-event availability refreshes for ${inline ? 'row' : 'bulk'} keyboard and click menus`, async ({ page }) => {
      let enabled = true
      const requests: string[][] = []
      await page.route('**/opsidata/clients/timer-event-enabled', async (route) => {
        const clientIds = route.request().postDataJSON() as string[]
        requests.push(clientIds)
        await route.fulfill({ json: Object.fromEntries(clientIds.map((id) => [id, enabled])) })
      })
      await page.goto('/clients')
      if (!inline) await selectFirstClientForQuickActions(page)

      const trigger = page.getByTestId(inline ? 'client-quick-actions-trigger-inline' : 'client-quick-actions-trigger').first()
      const timerAction = page.getByRole('option', {
        name: /^(Fire timer event|Timer-Ereignis feuern|Déclencher l'événement timer)$/,
      })
      const modes = ['keyboard', 'click'] as const
      for (const [index, mode] of modes.entries()) {
        enabled = mode !== 'keyboard'
        if (mode === 'keyboard') await trigger.press('Enter')
        else await trigger.click()

        await expect(page.getByRole('listbox')).toBeVisible()
        await expect.poll(() => requests.length).toBe(index + 1)
        expect(requests[index]!.length).toBeGreaterThan(0)
        if (enabled) await expect(timerAction).not.toHaveAttribute('data-disabled')
        else await expect(timerAction).toHaveAttribute('data-disabled')

        await page.mouse.move(0, 0)
        await page.getByRole('link', { name: /^(Support|Unterstützung|Assistance)$/ }).focus()
        await expect(page.getByRole('listbox')).toHaveCount(0)
      }
    })
  }

  test('action menus support search, keyboard selection and Escape dismissal', async ({ page }) => {
    await page.goto('/clients')
    const trigger = page.getByTestId('client-quick-actions-trigger-inline').first()
    await trigger.click()
    const listbox = page.getByRole('listbox')
    await expect(listbox).toBeVisible()

    const content = page.locator('[data-slot="content"]').filter({ has: listbox })
    const search = content.getByRole('combobox')
    await search.fill('deploy')
    await expect(search).toBeFocused()
    await expect(page.getByRole('option').filter({ hasText: /deploy|bereitstellen|déployer/i })).toBeVisible()

    await search.press('ArrowDown')
    await search.press('Enter')
    const dialog = page.getByRole('dialog').last()
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: /^(close|schließen|fermer)$/i }).click()
    await expect(dialog).toBeHidden()

    await trigger.click()
    await expect(listbox).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(listbox).toHaveCount(0)
  })

  test('notification dialog remains keyboard accessible at narrow widths', async ({ page }) => {
    await page.goto('/clients')
    await openInlineClientQuickActionDialog(page, /^(Notify|Benachrichtigen|Notifier)$/i)

    const dialog = page.getByRole('dialog').last()
    const message = dialog.getByRole('textbox').first()
    const notify = dialog.getByRole('button', { name: /^(Notify|Benachrichtigen|Notifier)$/i })
    await expect(message).toHaveAttribute('required', '')
    await expect(notify).toBeDisabled()

    for (const width of [1552, 375]) {
      await page.setViewportSize({ width, height: 920 })
      await expect(message).toBeVisible()
      const messageBox = await message.boundingBox()
      expect(messageBox).not.toBeNull()
    }

    await message.fill('Keyboard notification test')
    await message.press('Tab')
    await page.keyboard.press('Tab')
    await expect(notify).toBeFocused()
  })

  test('deployment starts on Enter in the password field only with complete credentials', async ({ page }) => {
    let requests = 0
    let requestData: unknown
    await page.route('**/opsidata/clients/deploy', (route) => {
      requests++
      requestData = route.request().postDataJSON()
      return route.fulfill({ json: 'Keyboard deployment output' })
    })
    await page.goto('/clients')
    await openInlineClientQuickActionDialog(page, /deploy|agent/i)
    const confirmation = page.getByRole('dialog').filter({ has: page.locator('input[type="password"]') })
    const password = confirmation.locator('input[type="password"]')

    for (const width of [1552, 375]) {
      await page.setViewportSize({ width, height: 920 })
      await expect(password).toBeVisible()
    }

    await password.press('Enter')
    await expect(confirmation).toBeVisible()
    expect(requests).toBe(0)

    await password.fill('preview-password')
    await password.press('Enter')
    await expect(confirmation).toBeVisible()
    expect(requests).toBe(0)

    await confirmation.getByRole('textbox').first().fill('preview-user')
    await password.press('Enter')
    await expect(confirmation).toBeHidden()
    await expect(page.getByRole('dialog').getByRole('region')).toHaveText('Keyboard deployment output')
    expect(requests).toBe(1)
    expect(requestData).toMatchObject({ username: 'preview-user', password: 'preview-password', type: 'windows' })
  })

  test('deployment results remain accessible without blocking navigation dialogs', async ({ page }) => {
    await page.route('**/opsidata/clients/deploy', (route) =>
      route.fulfill({ status: 400, json: { message: 'Deployment preview failed' } }),
    )
    await page.goto('/support')
    await page.getByRole('link', { name: 'Clients', exact: true }).click()
    await submitPreviewDeployment(page)
    await page.getByTestId('client-quick-actions-trigger-inline').first().click()
    await expect(page.getByRole('listbox')).toBeVisible()
    await openDeploymentResult(page)

    const deployment = page.getByRole('dialog', {
      name: /^(Client agent deployment|Client-Agent-Bereitstellung|Déploiement de l'agent client)$/,
    })
    await expect(deployment).toContainText('Deployment preview failed')
    await expect(page.getByRole('listbox')).toHaveCount(0)
    const closeDeployment = () =>
      deployment
        .getByRole('button', { name: /^(Move to background|In den Hintergrund|Mettre en arrière-plan)$/ })
        .last()
        .click()
    await closeDeployment()
    await expect(deployment).toBeHidden()

    await page.getByRole('button', { name: /^(New|Neu|Nouveau)$/ }).click()
    await page
      .getByRole('textbox', { name: /hostname|hostnamen|nom d.hôte/i })
      .first()
      .fill('unsaved-dialog-preview')
    await openDeploymentResult(page)
    await expect(deployment).toBeVisible()

    await page.evaluate(() => window.history.back())
    const guard = page.getByRole('dialog', { name: /^(Unsaved Changes|Ungespeicherte Änderungen|Modifications non enregistrées)$/ })
    await expect(guard).toBeVisible()
    await guard.getByRole('button', { name: /Stay on Page|Auf Seite bleiben|Rester sur la page/i }).click()
    await expect(guard).toBeHidden()
    await expect(deployment).toContainText('Deployment preview failed')

    await closeDeployment()
    await expect(deployment).toBeHidden()
    await page.getByRole('button', { name: /^(Reset|Zurücksetzen|Réinitialiser)$/ }).click()
    await openDeploymentResult(page)
    await expect(page.getByTestId('deployment-remove')).toHaveAccessibleName(/^(Close|Schließen|Fermer)$/)
    await page.getByTestId('deployment-remove').click()
    await expect(page.getByTestId('results-toggle')).toBeHidden()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.locator('[data-slot="overlay"]')).toHaveCount(0)

    await page.keyboard.press('Control+,')
    await expect(page.getByTestId('settings-dialog')).toBeVisible()
    await page.getByTestId('settings-close').click()
    await expect(page.getByTestId('settings-dialog')).toBeHidden()
  })

  test('deployment results keep an empty success open without saving it or showing a toast', async ({ page }) => {
    await page.route('**/opsidata/clients/deploy', (route) => route.fulfill({ json: '' }))
    await page.goto('/clients')
    await submitPreviewDeployment(page, true)
    await expect(page.getByRole('dialog')).toContainText(
      /No output was returned|Es wurde keine Ausgabe zurückgegeben|Aucune sortie n'a été renvoyée/,
    )
    await expect(page.getByTestId('results-toggle')).toBeHidden()
    await expect(
      page.getByText(/^(Deployment request completed\.|Bereitstellungsanfrage abgeschlossen\.|Requête de déploiement terminée\.)$/),
    ).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByTestId('results-toggle')).toBeHidden()
  })

  test('deployment results collect failure summaries and reopen details without starting another deployment', async ({ page }) => {
    let requests = 0
    await page.route('**/opsidata/clients/deploy', (route) => {
      requests++
      return route.fulfill({
        status: 400,
        json: { message: requests === 2 ? 'Preview deployment failed' : 'First deployment failed' },
      })
    })
    await page.goto('/clients')
    await expect(page.getByTestId('results-toggle')).toBeHidden()

    await submitPreviewDeployment(page)
    await expect(page.getByTestId('results-toggle')).toHaveAccessibleName(/\(1\)$/)
    await submitPreviewDeployment(page)
    await expect(page.getByTestId('results-toggle')).toHaveAccessibleName(/\(2\)$/)
    await expect(page.getByRole('dialog')).toHaveCount(0)

    const deployment = page.getByRole('dialog', {
      name: /^(Client agent deployment|Client-Agent-Bereitstellung|Déploiement de l'agent client)$/,
    })
    await openDeploymentResult(page)
    await expect(deployment).toContainText('Preview deployment failed')
    await closeQuickActionDialog(page)
    await openDeploymentResult(page, 1)
    await expect(deployment).toContainText('First deployment failed')
    await closeQuickActionDialog(page)
    expect(requests).toBe(2)

    await page.getByRole('link', { name: /^(Support|Unterstützung|Assistance)$/ }).click()
    await expect(page.getByTestId('results-toggle')).toHaveAccessibleName(/\(2\)$/)
    await openDeploymentResult(page, 1)
    await expect(deployment).toContainText('First deployment failed')
    await closeQuickActionDialog(page)
    expect(requests).toBe(2)

    await page.getByTestId('results-toggle').click()
    await expect(page.getByTestId('deployment-summary')).toHaveCount(2)
    await expect(page.getByTestId('deployment-summary-remove').first()).toHaveAccessibleName(/^(Close|Schließen|Fermer)$/)
    await page.getByTestId('deployment-summary-remove').first().click()
    await expect(page.getByTestId('deployment-summary')).toHaveCount(1)
    await expect(page.getByTestId('deployment-summary').first()).toHaveAttribute('data-deployment-id', '1')

    await page.reload()
    await expect(page.getByTestId('deployment-summary')).toHaveCount(0)
    await expect(page.getByTestId('results-toggle')).toBeHidden()
    expect(requests).toBe(2)
  })

  test('deployment results keep running entries when errors are cleared and remove hidden successes', async ({ page }) => {
    let finish!: () => void
    const finished = new Promise<void>((resolve) => {
      finish = resolve
    })
    let requests = 0
    await page.route('**/opsidata/clients/deploy', async (route) => {
      requests++
      if (requests === 2) await finished
      await route.fulfill(requests === 1 ? { status: 400, json: { message: 'First deployment failed' } } : { json: 'Deployment output' })
    })
    try {
      await page.goto('/clients')
      await submitPreviewDeployment(page)
      await expect(page.getByTestId('results-toggle')).toHaveAccessibleName(/\(1\)$/)
      await submitPreviewDeployment(page)
      await openDeploymentResult(page, 1)
      await expect(page.getByRole('dialog')).toContainText('First deployment failed')
      await closeQuickActionDialog(page)
      await page.getByTestId('results-toggle').click()
      await expect(page.getByTestId('deployment-summary')).toHaveCount(2)
      await expect(page.getByTestId('deployment-summary-remove').first()).toBeDisabled()
      await page.getByTestId('results-clear-completed').click()
      await expect(page.getByTestId('deployment-summary')).toHaveCount(1)
      await expect(page.getByTestId('results-clear-completed')).toBeDisabled()
      await page.getByTestId('deployment-summary').click()
      await expect(page.getByTestId('deployment-remove')).toBeDisabled()
      await closeQuickActionDialog(page)

      finish()
      const successToast = page.getByText(
        /^(Deployment request completed\.|Bereitstellungsanfrage abgeschlossen\.|Requête de déploiement terminée\.)$/,
      )
      await expect(successToast).toBeVisible()
      await expect(page.getByTestId('deployment-summary')).toHaveCount(0)
      await expect(page.getByTestId('results-toggle')).toBeHidden()
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await expect(page.getByRole('button', { name: /^(Show result|Ergebnis anzeigen|Afficher le résultat)$/ })).toHaveCount(0)
      await expect(successToast).toBeHidden({ timeout: 8000 })
      expect(requests).toBe(2)
    } finally {
      finish()
    }
  })

  test('deployment results show output directly or notify when their details are closed', async ({ page }) => {
    let finishFirst!: () => void
    let finishSecond!: () => void
    const first = new Promise<void>((resolve) => {
      finishFirst = resolve
    })
    const second = new Promise<void>((resolve) => {
      finishSecond = resolve
    })
    let requests = 0
    await page.route('**/opsidata/clients/deploy', async (route) => {
      requests++
      if (requests === 1) {
        await first
        await route.fulfill({ json: 'Visible deployment output' })
      } else {
        await second
        await route.fulfill({ status: 400, json: { message: 'Hidden deployment failed' } })
      }
    })
    try {
      await page.goto('/clients')
      await submitPreviewDeployment(page, true)
      finishFirst()
      await expect(page.getByRole('dialog').getByRole('region')).toHaveText('Visible deployment output')
      const notificationAction = page.getByRole('button', { name: /^(Show result|Ergebnis anzeigen|Afficher le résultat)$/ })
      await expect(notificationAction).toHaveCount(0)
      await expect(page.getByTestId('results-toggle')).toBeHidden()
      await expect(
        page.getByText(/^(Deployment request completed\.|Bereitstellungsanfrage abgeschlossen\.|Requête de déploiement terminée\.)$/),
      ).toHaveCount(0)
      await closeQuickActionDialog(page)
      await expect(page.getByTestId('results-toggle')).toBeHidden()

      await submitPreviewDeployment(page, true)
      await closeQuickActionDialog(page)
      finishSecond()
      await expect(notificationAction).toBeVisible()
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await expect(page.getByTestId('results-toggle')).toHaveAccessibleName(/\(1\)$/)
      await page.mouse.move(0, 0)
      await expect(page.getByRole('listbox')).toHaveCount(0)
      await page.getByTestId('client-quick-actions-trigger-inline').first().click()
      await expect(page.getByRole('listbox')).toBeVisible()
      await notificationAction.click()
      await expect(page.getByRole('dialog')).toContainText('Hidden deployment failed')
      await expect(page.getByRole('listbox')).toHaveCount(0)
      await expect(notificationAction).toBeHidden()
      expect(requests).toBe(2)
    } finally {
      finishFirst()
      finishSecond()
    }
  })

  test('product quick action condition fields are stacked', async ({ page }) => {
    await seedClientSelection(page)
    await page.goto('/products/LocalbootProduct', { waitUntil: 'domcontentloaded' })
    await mockClientActionResponse(page)
    await page.getByRole('main').getByTestId('product-quick-actions-trigger').click()
    const dialog = page.getByRole('dialog').last()
    await expect(dialog).toBeVisible()
    const status = page.getByTestId('product-quick-actions-installation-status')
    const result = page.getByTestId('product-quick-actions-action-result')
    await expect(status).toBeVisible()
    await expect(result).toBeVisible()
    const statusLabel = dialog.getByText(/^(Installation status|Installationsstatus|Statut d'installation)$/i)
    const resultLabel = dialog.getByText(/^(Result|Ergebnis|Résultat)$/i)
    await expect(statusLabel).toHaveCSS('font-weight', '500')
    await expect(resultLabel).toHaveCSS('font-weight', '500')

    for (const width of [1552, 375]) {
      await page.setViewportSize({ width, height: 920 })
      const statusBox = await status.boundingBox()
      const resultBox = await result.boundingBox()
      expect(statusBox).not.toBeNull()
      expect(resultBox).not.toBeNull()
      expect(statusBox!.y + statusBox!.height).toBeLessThanOrEqual(resultBox!.y)
    }
  })

  test('process-action fields stay stacked at narrow widths', async ({ page }) => {
    await seedClientSelection(page)
    await page.goto('/products/LocalbootProduct', { waitUntil: 'domcontentloaded' })
    const processActions = page.getByRole('main').getByRole('button', {
      name: /^(Process actions|Prozessaktionen|Actions de processus)$/i,
    })
    await processActions.click()
    const dialog = page.getByRole('dialog').filter({
      has: page.getByRole('heading', { name: /^(Process actions|Prozessaktionen|Actions de processus)$/i }),
    })
    await expect(dialog).toBeVisible()

    const productsLabel = dialog.getByText(/^(Products|Produkte|Produits)$/i)
    const visibilityLabel = dialog.getByText(/^(Visibility|Sichtbarkeit|Visibilité)$/i)
    const clientsLabel = dialog.getByText(/^(Clients|Kunden) \(\d+\)$/i)
    const firstOption = dialog.getByRole('radio').first()
    const reset = dialog.getByRole('button', { name: /^(Reset|Zurücksetzen|Réinitialiser)$/i })

    for (const width of [1552, 375]) {
      await page.setViewportSize({ width, height: 920 })
      const productsBox = await productsLabel.boundingBox()
      const optionBox = await firstOption.boundingBox()
      const visibilityBox = await visibilityLabel.boundingBox()
      const clientsBox = await clientsLabel.boundingBox()
      const resetBox = await reset.boundingBox()
      expect(productsBox).not.toBeNull()
      expect(optionBox).not.toBeNull()
      expect(visibilityBox).not.toBeNull()
      expect(clientsBox).not.toBeNull()
      expect(resetBox).not.toBeNull()
      expect(productsBox!.y + productsBox!.height).toBeLessThanOrEqual(optionBox!.y)
      expect(optionBox!.y + optionBox!.height).toBeLessThanOrEqual(visibilityBox!.y)
      expect(visibilityBox!.y).toBeLessThan(clientsBox!.y)
      expect(clientsBox!.y + clientsBox!.height).toBeLessThanOrEqual(resetBox!.y)
    }
    await expect(dialog.getByRole('button').last()).toBeEnabled()
  })

  test('client quick actions dropdown open', async ({ page }) => {
    test.setTimeout(process.env.CI_PIPELINE_SOURCE === 'schedule' ? 480_000 : 270_000)
    await runUITest(page, {
      name: 'quickactions-client-dropdown',
      route: '/clients',
      waitAfterNav: 0,
      skipKeyboardWalk: true,
      functional: async (p) => {
        const menuItems = await openClientQuickActionsMenu(p)
        expect(await menuItems.count()).toBeGreaterThan(0)
      },
      checkpoints: [
        {
          name: 'quickactions-client-popup',
          run: async (p) => {
            const menuItems = await openClientQuickActionsMenu(p)
            const firstAction = menuItems.first()
            await expect(firstAction).toBeVisible({ timeout: 10000 })
            await firstAction.click()
            await expect(p.locator('[role="dialog"]').first()).toBeVisible({ timeout: 5000 })
          },
          afterChecks: async (p) => {
            const dialog = p.locator('[role="dialog"]').first()
            await p.keyboard.press('Escape')
            await expect(dialog).toBeHidden()
          },
          reset: reopenClientQuickActionsMenu,
          vrMask: ['[data-testid="session-timer"]', '[class*="timestamp"]'],
          skipKeyboardWalk: true,
        },
        {
          name: 'quickactions-product-popup',
          run: async (p) => {
            await mockClientActionResponse(p)
            await openProductQuickActions(p)
          },
          afterChecks: async (p) => {
            const dialog = p.locator('[role="dialog"]').first()
            await p.keyboard.press('Escape')
            await expect(dialog).toBeHidden()
          },
          reset: reopenClientQuickActionsMenu,
          skipKeyboardWalk: false,
        },
      ],
      vrMask: ['[data-testid="session-timer"]'],
      elementShots: [
        clientQuickActionDialogShot('quickactions-client-deploy-agent-dialog', /deploy|agent/i),
        {
          name: 'opsi-webgui-product-quick-actions-preview',
          captureSelector: '[role="dialog"]',
          before: async (p) => {
            await mockClientActionResponse(p)
            await openProductQuickActions(p, true)
          },
          after: closeQuickActionDialog,
        },
      ],
    })
  })
})
