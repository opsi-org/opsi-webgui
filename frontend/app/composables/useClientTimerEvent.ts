/*
 * This file is part of the OPSI-WebGUI application.
 * OPSI-WebGUI is the web-based management interface for OPSI.
 * https://opsi.org/en/
 *
 * Copyright (c) UIB GmbH info@uib.de 2026
 * All rights reserved.
 * License: AGPL-3.0
 */

import type { Ref } from 'vue'
import { formatApiErrorMessage } from './useApiHelpers'

export function useClientTimerEvent(clientIds: () => string[], menuOpen: Ref<boolean>) {
  const { getClientsTimerEventEnabled } = useApiHelpers()
  const enabled = ref<Record<string, boolean> | null>(null)
  const error = ref<string | null>(null)
  const loading = ref(false)
  let requestId = 0

  const eligibleClientIds = computed(() => clientIds().filter((id) => enabled.value?.[id] === true))
  const disabled = computed(() => loading.value || eligibleClientIds.value.length === 0)

  async function refresh() {
    const currentRequestId = ++requestId
    enabled.value = null
    error.value = null
    loading.value = true
    const response = await getClientsTimerEventEnabled([...clientIds()])
    if (currentRequestId !== requestId) return
    loading.value = false
    if (response.error || !response.data) {
      error.value = response.error ? formatApiErrorMessage(response.error) : ''
      return
    }
    enabled.value = response.data
  }

  watch(
    () => [...clientIds()],
    () => {
      requestId++
      enabled.value = null
      error.value = null
      loading.value = false
      if (menuOpen.value && clientIds().length > 0) void refresh()
    },
    { flush: 'sync' },
  )

  watch(menuOpen, (open) => {
    if (open && clientIds().length > 0) void refresh()
  })

  return { eligibleClientIds, disabled, loading, error }
}
