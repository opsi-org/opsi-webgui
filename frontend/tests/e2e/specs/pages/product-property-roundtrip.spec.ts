/*
 * This file is part of the OPSI-WebGUI application.
 * OPSI-WebGUI is the web-based management interface for OPSI.
 * https://opsi.org/en/
 *
 * Copyright (c) UIB GmbH info@uib.de 2026
 * All rights reserved.
 * License: AGPL-3.0
 */

import { randomUUID } from 'node:crypto'
import { request, type APIRequestContext, type Locator, type Page } from '@playwright/test'
import { test, expect } from '../../fixtures'

type PropertyValue = string | boolean
type PropertyState = {
  productId: string
  propertyId: string
  objectId: string
  values: PropertyValue[]
}

type TextCase = {
  kind: 'text'
  name: string
  multiValue: boolean
  initial: string[]
  changed: string[]
  restoreOriginal?: boolean
}

type BoolCase = {
  kind: 'boolean'
  name: string
  multiValue: false
  initial: [boolean]
  changed: [boolean]
}

// Equivalent to values = [ "[\"cn=computers\\, dc=example\\, dc=privat\"]", ].
const ldapValues: [string] = ['["cn=computers\\, dc=example\\, dc=privat"]']
const ldap = ldapValues[0]
const escapedLdap = String.raw`[\"cn=computers\, dc=example\, dc=privat\"]`
const cases: (TextCase | BoolCase)[] = [
  { kind: 'text', name: 'single ordinary', multiValue: false, initial: ['first'], changed: ['First'] },
  {
    kind: 'text',
    name: 'single LDAP list literal',
    multiValue: false,
    initial: ldapValues,
    changed: [ldap.replace('privat', 'private')],
    restoreOriginal: true,
  },
  {
    kind: 'text',
    name: 'single escaped LDAP list literal',
    multiValue: false,
    initial: [escapedLdap],
    changed: [escapedLdap.replace('privat', 'private')],
    restoreOriginal: true,
  },
  {
    kind: 'text',
    name: 'single JSON list literal',
    multiValue: false,
    initial: ['["first", "second"]'],
    changed: ['["first", "Second"]'],
    restoreOriginal: true,
  },
  { kind: 'text', name: 'single escaped path', multiValue: false, initial: [String.raw`C:\new\test`], changed: [String.raw`C:\new\test2`] },
  { kind: 'text', name: 'single empty string', multiValue: false, initial: [''], changed: ['value'] },
  { kind: 'text', name: 'multi ordinary', multiValue: true, initial: ['first', 'second'], changed: ['first', 'Second'] },
  {
    kind: 'text',
    name: 'multi LDAP list literal',
    multiValue: true,
    initial: ldapValues,
    changed: [ldap.replace('privat', 'private')],
    restoreOriginal: true,
  },
  {
    kind: 'text',
    name: 'multi escaped LDAP list literal',
    multiValue: true,
    initial: [escapedLdap],
    changed: [escapedLdap.replace('privat', 'private')],
    restoreOriginal: true,
  },
  {
    kind: 'text',
    name: 'multi JSON list literal',
    multiValue: true,
    initial: ['["first", "second"]'],
    changed: ['["first", "Second"]'],
    restoreOriginal: true,
  },
  { kind: 'text', name: 'multi empty list', multiValue: true, initial: [], changed: ['value'] },
  { kind: 'text', name: 'multi empty string', multiValue: true, initial: [''], changed: ['value'] },
  { kind: 'text', name: 'multi LDAP and delimiters', multiValue: true, initial: [ldap, 'one;two'], changed: [ldap, 'one;Two'] },
  {
    kind: 'text',
    name: 'multi JSON and Unicode',
    multiValue: true,
    initial: ['["first", "second"]', 'Grüße'],
    changed: ['["first", "second"]', 'grüße'],
  },
  { kind: 'boolean', name: 'boolean false to true', multiValue: false, initial: [false], changed: [true] },
  { kind: 'boolean', name: 'boolean true to false', multiValue: false, initial: [true], changed: [false] },
]

async function rpc<T>(api: APIRequestContext, method: string, params: unknown): Promise<T> {
  const response = await api.post('/rpc', { data: { jsonrpc: '2.0', id: 1, method, params } })
  expect(response.ok(), `${method}: HTTP ${response.status()}`).toBeTruthy()
  const body: { result: T; error?: { message: string } } = await response.json()
  expect(body.error, `${method}: ${body.error?.message ?? ''}`).toBeUndefined()
  return body.result
}

async function readState(api: APIRequestContext, productId: string, objectId: string, propertyId = 'test-value'): Promise<PropertyValue[]> {
  const states = await rpc<PropertyState[]>(api, 'productPropertyState_getObjects', [[], { productId, propertyId, objectId }])
  expect(states).toHaveLength(1)
  return states[0]!.values
}

async function openProduct(page: Page, productId: string, depotId: string, clientId?: string): Promise<Locator> {
  await page.addInitScript(
    ({ depot, client }) => {
      localStorage.setItem(
        'opsi-webgui-selection',
        JSON.stringify({ configServer: depot, selectedServers: [depot], selectedClients: client ? [client] : [] }),
      )
    },
    { depot: depotId, client: clientId },
  )
  await page.goto(`/products?type=localboot&filter=${encodeURIComponent(productId)}`)
  const row = page.locator(`tr[id="products-localboot-row-${productId}"]`)
  await expect(row).toBeVisible({ timeout: 30000 })
  await row.getByRole('button', { name: /configuration|konfiguration|configuration/i }).click()
  const panel = page.getByTestId('detail-panel')
  await expect(panel.getByText('test-value', { exact: true })).toBeVisible()
  return panel
}

async function saveChanges(page: Page, panel: Locator, productId: string, expected: string | boolean | string[]) {
  await panel.getByRole('button', { name: /unsaved changes|ungespeicherte änderungen|modifications non enregistrées/i }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText('test-value', { exact: true })).toBeVisible()
  const save = page.waitForRequest((req) => req.method() === 'POST' && req.url().includes(`/products/${productId}/properties`))
  await dialog.getByRole('button', { name: /save all|alle speichern|tout enregistrer/i }).click()
  const body = (await save).postDataJSON() as { properties: Record<string, unknown> }
  expect(body.properties).toEqual({ 'test-value': expected })
  const response = await (await save).response()
  expect(response?.ok(), `Save failed: ${response?.status()}`).toBeTruthy()
  await expect(
    panel.getByRole('button', { name: /unsaved changes|ungespeicherte änderungen|modifications non enregistrées/i }),
  ).toHaveCount(0)
}

test.describe('Product property round trip between OPSI and WebGUI', () => {
  for (const target of ['depot', 'client'] as const) {
    for (const scenario of cases) {
      test(`${target}: ${scenario.name}`, async ({ page, baseURL }) => {
        const backendURL = new URL(process.env.OPSICONFD_URL || baseURL!)
        if (!process.env.OPSICONFD_URL && backendURL.port === '3000') {
          backendURL.protocol = 'https:'
          backendURL.port = process.env.OPSICONFD_PORT || '4447'
        }
        const api = await request.newContext({
          baseURL: backendURL.origin,
          ignoreHTTPSErrors: true,
          httpCredentials: { username: process.env.TEST_USER || 'adminuser', password: process.env.TEST_PASSWORD || 'adminuser' },
        })
        const productId = `pw-property-${randomUUID().replaceAll('-', '').slice(0, 12)}`
        const clientId = `${productId}.test.local`
        let depotId = ''
        try {
          const serverResponse = await api.get('/addons/webgui/api/user/opsiserver')
          expect(serverResponse.ok()).toBeTruthy()
          const server: { result: string } = await serverResponse.json()
          depotId = server.result
          const objectId = target === 'depot' ? depotId : clientId
          await rpc(api, 'product_createObjects', [
            [{ type: 'LocalbootProduct', id: productId, name: productId, productVersion: '1.0', packageVersion: '1' }],
          ])
          await rpc(api, 'productOnDepot_createObjects', [
            [{ productId, productVersion: '1.0', packageVersion: '1', productType: 'LocalbootProduct', depotId }],
          ])
          await rpc(api, 'productProperty_createObjects', [
            [
              {
                type: scenario.kind === 'boolean' ? 'BoolProductProperty' : 'UnicodeProductProperty',
                productId,
                productVersion: '1.0',
                packageVersion: '1',
                propertyId: 'test-value',
                possibleValues: scenario.kind === 'boolean' ? [false, true] : ['initial', 'other'],
                defaultValues: scenario.kind === 'boolean' ? [false] : ['initial'],
                multiValue: scenario.multiValue,
                editable: true,
              },
              ...['untouched-empty-list', 'untouched-empty-string'].map((propertyId) => ({
                type: 'UnicodeProductProperty',
                productId,
                productVersion: '1.0',
                packageVersion: '1',
                propertyId,
                possibleValues: ['initial'],
                defaultValues: ['initial'],
                multiValue: true,
                editable: true,
              })),
            ],
          ])
          if (target === 'client') await rpc(api, 'host_createObjects', [[{ type: 'OpsiClient', id: clientId }]])
          await rpc(api, 'productPropertyState_createObjects', [
            [
              { productId, propertyId: 'test-value', objectId, values: scenario.initial },
              { productId, propertyId: 'untouched-empty-list', objectId, values: [] },
              { productId, propertyId: 'untouched-empty-string', objectId, values: [''] },
            ],
          ])
          const initial = await readState(api, productId, objectId)
          expect(initial).toEqual([...scenario.initial].sort())
          expect(await readState(api, productId, objectId, 'untouched-empty-list')).toEqual([])
          expect(await readState(api, productId, objectId, 'untouched-empty-string')).toEqual([''])

          const panel = await openProduct(page, productId, depotId, target === 'client' ? clientId : undefined)
          if (scenario.kind === 'boolean') {
            const checkbox = panel.getByRole('checkbox', { name: 'test-value', exact: true })
            if (scenario.initial[0]) await expect(checkbox).toBeChecked()
            else await expect(checkbox).not.toBeChecked()
            await checkbox.click()
            await checkbox.click()
            await expect(
              panel.getByRole('button', { name: /unsaved changes|ungespeicherte änderungen|modifications non enregistrées/i }),
            ).toHaveCount(0)
            expect(await readState(api, productId, objectId)).toEqual(initial)
            await checkbox.click()
            await saveChanges(page, panel, productId, scenario.changed[0])
            await expect.poll(() => readState(api, productId, objectId), { timeout: 5000 }).toEqual(scenario.changed)
            const reopened = await openProduct(page, productId, depotId, target === 'client' ? clientId : undefined)
            const reloadedCheckbox = reopened.getByRole('checkbox', { name: 'test-value', exact: true })
            if (scenario.changed[0]) await expect(reloadedCheckbox).toBeChecked()
            else await expect(reloadedCheckbox).not.toBeChecked()
            await reloadedCheckbox.click()
            await reloadedCheckbox.click()
            await expect(
              reopened.getByRole('button', { name: /unsaved changes|ungespeicherte änderungen|modifications non enregistrées/i }),
            ).toHaveCount(0)
            expect(await readState(api, productId, objectId)).toEqual(scenario.changed)
            expect(await readState(api, productId, objectId, 'untouched-empty-list')).toEqual([])
            expect(await readState(api, productId, objectId, 'untouched-empty-string')).toEqual([''])
            return
          }
          const control = panel.getByRole('button', { name: 'test-value', exact: true })
          await expect(control).toBeVisible()
          if (scenario.multiValue && initial.length === 0)
            await expect(control).toContainText(/select values|werte auswählen|sélectionner/i)
          if (scenario.multiValue && initial.length > 0) {
            await expect(control.locator('span.inline-flex.items-center')).toHaveText(initial.map(String))
          } else if (initial[0]) {
            await expect(control).toHaveText(String(initial[0]))
          }

          let writes = 0
          page.on('request', (req) => {
            if (req.method() === 'POST' && req.url().includes(`/products/${productId}/properties`)) writes++
          })
          await control.click()
          if (scenario.multiValue && initial.length > 0 && initial.at(-1) !== '') {
            const value = String(initial.at(-1)!)
            await page.getByRole('button', { name: value, exact: true }).click()
            await page.getByRole('button', { name: value, exact: true }).click()
          } else if (!scenario.multiValue && initial[0]) {
            const input = page.getByRole('textbox', { name: /add value|wert hinzufügen|ajouter une valeur/i })
            await input.fill(String(initial[0]))
            await input.press('Enter')
          } else if (!scenario.multiValue) {
            await page.getByRole('button', { name: /^\((empty|leer|vide)\)$/i }).click()
          }
          await page.keyboard.press('Escape')
          await expect(
            panel.getByRole('button', { name: /unsaved changes|ungespeicherte änderungen|modifications non enregistrées/i }),
          ).toHaveCount(0)
          expect(writes).toBe(0)
          expect(await readState(api, productId, objectId)).toEqual(initial)

          await control.click()
          let submitted: string | string[]
          if (scenario.multiValue) {
            const removed = initial.find((value) => !scenario.changed.includes(String(value)))
            const added = scenario.changed.find((value) => !scenario.initial.includes(value))!
            if (removed === '') await page.locator('button[aria-pressed="true"]').click()
            else if (removed !== undefined) await page.getByRole('button', { name: String(removed), exact: true }).click()
            const input = page.getByRole('dialog', { name: 'test-value' }).getByRole('textbox', { name: /^(filter|filtre)$/i })
            await input.fill(added)
            await input.press('Enter')
            submitted = [...initial.filter((value) => value !== removed).map(String), added]
          } else {
            const input = page.getByRole('textbox', { name: /add value|wert hinzufügen|ajouter une valeur/i })
            await input.fill(scenario.changed[0]!)
            await input.press('Enter')
            submitted = scenario.changed[0]!
          }
          await page.keyboard.press('Escape')
          await saveChanges(page, panel, productId, submitted)
          await expect.poll(() => readState(api, productId, objectId), { timeout: 5000 }).toEqual([...scenario.changed].sort())

          const reopened = await openProduct(page, productId, depotId, target === 'client' ? clientId : undefined)
          const reloadedControl = reopened.getByRole('button', { name: 'test-value', exact: true })
          let displayedValues: string[] = []
          if (Array.isArray(submitted)) {
            const tags = reloadedControl.locator('span.inline-flex.items-center')
            await expect.poll(async () => (await tags.allTextContents()).sort()).toEqual([...scenario.changed].sort())
            displayedValues = await tags.allTextContents()
          } else {
            await expect(reloadedControl).toHaveText(scenario.changed[0]!)
          }
          await reloadedControl.click()
          if (Array.isArray(submitted)) {
            const value = displayedValues.at(-1)!
            await page.getByRole('button', { name: value, exact: true }).click()
            await page.getByRole('button', { name: value, exact: true }).click()
          } else {
            const input = page.getByRole('textbox', { name: /add value|wert hinzufügen|ajouter une valeur/i })
            await input.fill(scenario.changed[0]!)
            await input.press('Enter')
          }
          await page.keyboard.press('Escape')
          await expect(
            reopened.getByRole('button', { name: /unsaved changes|ungespeicherte änderungen|modifications non enregistrées/i }),
          ).toHaveCount(0)
          expect(writes).toBe(1)
          expect(await readState(api, productId, objectId)).toEqual([...scenario.changed].sort())
          if (scenario.restoreOriginal) {
            expect(initial).toHaveLength(1)
            await reloadedControl.click()
            if (scenario.multiValue) {
              await page.getByRole('button', { name: scenario.changed[0], exact: true }).click()
              const input = page.getByRole('dialog', { name: 'test-value' }).getByRole('textbox', { name: /^(filter|filtre)$/i })
              await input.fill(String(initial[0]))
              await input.press('Enter')
            } else {
              const input = page.getByRole('textbox', { name: /add value|wert hinzufügen|ajouter une valeur/i })
              await input.fill(String(initial[0]))
              await input.press('Enter')
            }
            await page.keyboard.press('Escape')
            await saveChanges(page, reopened, productId, scenario.multiValue ? initial.map(String) : String(initial[0]))
            await expect.poll(() => readState(api, productId, objectId), { timeout: 5000 }).toEqual(initial)
            const restored = await openProduct(page, productId, depotId, target === 'client' ? clientId : undefined)
            const restoredControl = restored.getByRole('button', { name: 'test-value', exact: true })
            if (scenario.multiValue) await expect(restoredControl.locator('span.inline-flex.items-center')).toHaveText(initial.map(String))
            else await expect(restoredControl).toHaveText(String(initial[0]))
            expect(writes).toBe(2)
          }
          expect(await readState(api, productId, objectId, 'untouched-empty-list')).toEqual([])
          expect(await readState(api, productId, objectId, 'untouched-empty-string')).toEqual([''])
        } finally {
          await rpc(api, 'product_delete', { id: productId })
          if (target === 'client') await rpc(api, 'host_delete', { id: clientId })
          await api.dispose()
        }
      })
    }
  }
})
