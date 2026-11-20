/*
 * This file is part of the OPSI-WebGUI application.
 * OPSI-WebGUI is the web-based management interface for OPSI.
 * https://opsi.org/en/
 *
 * Copyright (c) UIB GmbH info@uib.de 2026
 * All rights reserved.
 * License: AGPL-3.0
 */

import { createPinia, setActivePinia } from 'pinia'
import { nextTick, ref, watch } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useSelectionStore } from '~/stores/selectionStore'

describe('selectionStore client selection', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('keeps a snapshot separate from the table selection buffer', () => {
    const store = useSelectionStore()
    const tableKeys = ['client-a']

    store.setClients(tableKeys)
    tableKeys.push('client-b')

    expect(store.selectedClients).toEqual(['client-a'])
    expect(store.selectionSource).toBe('table')
  })

  it('notifies product scope watchers after each table selection change', async () => {
    const store = useSelectionStore()
    const tableKeys = ref(['client-a'])
    const reloadProducts = vi.fn()
    const stop = watch(() => store.selectedClients, reloadProducts)

    try {
      store.setClients(tableKeys.value)
      await nextTick()
      expect(reloadProducts).toHaveBeenCalledTimes(1)

      tableKeys.value.push('client-b')
      store.setClients(tableKeys.value)
      await nextTick()
      expect(reloadProducts).toHaveBeenCalledTimes(2)
      expect(store.selectedClients).toEqual(['client-a', 'client-b'])

      tableKeys.value.splice(0, 1)
      store.setClients(tableKeys.value)
      await nextTick()
      expect(reloadProducts).toHaveBeenCalledTimes(3)
      expect(store.selectedClients).toEqual(['client-b'])

      tableKeys.value.splice(0)
      store.setClients(tableKeys.value)
      await nextTick()
      expect(reloadProducts).toHaveBeenCalledTimes(4)
      expect(store.selectedClients).toEqual([])
    } finally {
      stop()
    }
  })

  it('preserves the selection source and notifies when clients are replaced', async () => {
    const store = useSelectionStore()
    const reloadProducts = vi.fn()
    store.setClients(['client-a'], 'quickpanel')
    const stop = watch(() => store.selectedClients, reloadProducts)

    try {
      store.setClients(['client-b'], 'groups')
      await nextTick()

      expect(reloadProducts).toHaveBeenCalledOnce()
      expect(store.selectedClients).toEqual(['client-b'])
      expect(store.selectionSource).toBe('groups')
    } finally {
      stop()
    }
  })
})
