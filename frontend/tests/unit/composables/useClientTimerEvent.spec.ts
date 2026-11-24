/*
 * This file is part of the OPSI-WebGUI application.
 * OPSI-WebGUI is the web-based management interface for OPSI.
 * https://opsi.org/en/
 *
 * Copyright (c) UIB GmbH info@uib.de 2026
 * All rights reserved.
 * License: AGPL-3.0
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { useClientTimerEvent } from '../../../app/composables/useClientTimerEvent'

describe('client timer event availability', () => {
  const getClientsTimerEventEnabled = vi.fn()
  let scope: ReturnType<typeof effectScope>

  beforeEach(() => {
    getClientsTimerEventEnabled.mockReset()
    getClientsTimerEventEnabled.mockResolvedValue({ data: { active: true, inactive: false }, error: null })
    vi.stubGlobal('useApiHelpers', () => ({ getClientsTimerEventEnabled }))
    scope = effectScope()
  })

  afterEach(() => {
    scope.stop()
    vi.unstubAllGlobals()
  })

  function setup(ids = ['active', 'inactive']) {
    const clientIds = ref(ids)
    const menuOpen = ref(false)
    const timer = scope.run(() => useClientTimerEvent(() => clientIds.value, menuOpen))!
    return { clientIds, menuOpen, ...timer }
  }

  async function settle() {
    await nextTick()
    await nextTick()
  }

  it('does not fetch configuration for unopened row menus', () => {
    const timer = setup(['inactive'])
    expect(getClientsTimerEventEnabled).not.toHaveBeenCalled()
    expect(timer.disabled.value).toBe(true)
  })

  it('disables the action until configuration has loaded', async () => {
    let resolve!: (value: { data: Record<string, boolean>; error: null }) => void
    getClientsTimerEventEnabled.mockReturnValue(new Promise((done) => (resolve = done)))
    const timer = setup(['active'])
    timer.menuOpen.value = true
    await nextTick()

    expect(timer.loading.value).toBe(true)
    expect(timer.disabled.value).toBe(true)
    resolve({ data: { active: true }, error: null })
    await settle()

    expect(timer.loading.value).toBe(false)
    expect(timer.disabled.value).toBe(false)
  })

  it('disables only the inactive client row', async () => {
    const active = setup(['active'])
    const inactive = setup(['inactive'])
    active.menuOpen.value = true
    inactive.menuOpen.value = true
    await settle()

    expect(active.disabled.value).toBe(false)
    expect(inactive.disabled.value).toBe(true)
    expect(inactive.eligibleClientIds.value).toEqual([])
  })

  it('keeps mixed bulk selections enabled and includes only eligible clients', async () => {
    const timer = setup()
    timer.menuOpen.value = true
    await settle()

    expect(getClientsTimerEventEnabled).toHaveBeenCalledExactlyOnceWith(['active', 'inactive'])
    expect(timer.disabled.value).toBe(false)
    expect(timer.eligibleClientIds.value).toEqual(['active'])
  })

  it('treats missing configuration as inactive and never sends an empty lookup', async () => {
    const timer = setup(['unknown'])
    timer.menuOpen.value = true
    await settle()
    expect(timer.disabled.value).toBe(true)
    expect(timer.eligibleClientIds.value).toEqual([])

    timer.clientIds.value = []
    await settle()
    expect(getClientsTimerEventEnabled).toHaveBeenCalledTimes(1)
  })

  it('invalidates configuration on selection changes, including while the menu is closed', async () => {
    const timer = setup(['active'])
    timer.menuOpen.value = true
    await settle()
    timer.menuOpen.value = false
    await settle()
    expect(timer.disabled.value).toBe(false)

    timer.clientIds.value = ['inactive']
    expect(timer.disabled.value).toBe(true)
    expect(getClientsTimerEventEnabled).toHaveBeenCalledTimes(1)
    timer.menuOpen.value = true
    await settle()
    expect(getClientsTimerEventEnabled).toHaveBeenLastCalledWith(['inactive'])
    expect(timer.disabled.value).toBe(true)
  })

  it('ignores stale responses after a selection change', async () => {
    let resolve!: (value: { data: Record<string, boolean>; error: null }) => void
    getClientsTimerEventEnabled.mockReturnValueOnce(new Promise((done) => (resolve = done)))
    const timer = setup(['active'])
    timer.menuOpen.value = true
    await nextTick()

    timer.clientIds.value = ['inactive']
    await settle()
    resolve({ data: { inactive: true }, error: null })
    await settle()

    expect(timer.eligibleClientIds.value).toEqual([])
    expect(timer.disabled.value).toBe(true)
  })

  it('exposes lookup errors, keeps the action disabled, and retries when reopened', async () => {
    getClientsTimerEventEnabled.mockResolvedValueOnce({ data: null, error: new Error('Permission denied') })
    const timer = setup(['active'])
    timer.menuOpen.value = true
    await settle()
    expect(timer.disabled.value).toBe(true)
    expect(timer.error.value).toBe('Permission denied')

    timer.menuOpen.value = false
    await settle()
    timer.menuOpen.value = true
    await settle()
    expect(timer.error.value).toBeNull()
    expect(timer.disabled.value).toBe(false)
  })
})
