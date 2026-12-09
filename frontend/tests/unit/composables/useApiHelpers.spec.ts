/*
 * This file is part of the OPSI-WebGUI application.
 * OPSI-WebGUI is the web-based management interface for OPSI.
 * https://opsi.org/en/
 *
 * Copyright (c) UIB GmbH info@uib.de 2026
 * All rights reserved.
 * License: AGPL-3.0
 */

import { describe, expect, it } from 'vitest'
import { buildQueryString, normalizeActionResults, useApiHelpers } from '~/app/composables/useApiHelpers'
import { afterEach, vi } from 'vitest'

describe('buildQueryString', () => {
  it('omits null and undefined optional parameters', () => {
    expect(buildQueryString({ filterQuery: undefined, hardwareClass: null, page: 1, perPage: 100 })).toBe('?page=1&perPage=100')
  })

  describe('product icons API', () => {
    afterEach(() => {
      vi.unstubAllGlobals()
    })

    it('requests icons only for the supplied products', async () => {
      const icon = { productId: 'product', productVersion: '1', packageVersion: '2', data: 'aW1hZ2U=' }
      const raw = vi.fn().mockResolvedValue({ _data: [icon], headers: new Headers() })
      vi.stubGlobal('useNuxtApp', () => ({ $customFetch: { raw } }))

      const response = await useApiHelpers().getProductIcons(['product'])

      expect(raw).toHaveBeenCalledWith('/opsidata/producticons', {
        method: 'POST',
        body: ['product'],
      })
      expect(response.data).toEqual([icon])
      expect(response.error).toBeNull()
    })

    it('surfaces API and malformed response errors', async () => {
      const raw = vi
        .fn()
        .mockRejectedValueOnce(new Error('API failed'))
        .mockResolvedValueOnce({ _data: [{}], headers: new Headers() })
      vi.stubGlobal('useNuxtApp', () => ({ $customFetch: { raw } }))

      expect((await useApiHelpers().getProductIcons(['product'])).error?.message).toBe('API failed')
      expect((await useApiHelpers().getProductIcons(['product'])).error?.message).toBe('Invalid product icons response')
    })
  })

  describe('timer event API helpers', () => {
    afterEach(() => {
      vi.unstubAllGlobals()
    })

    it('queries the effective timer configuration for all clients in one request', async () => {
      const raw = vi.fn().mockResolvedValue({
        _data: { active: true, inactive: false },
        headers: new Headers(),
      })
      vi.stubGlobal('useNuxtApp', () => ({ $customFetch: { raw } }))

      const response = await useApiHelpers().getClientsTimerEventEnabled(['active', 'inactive'])

      expect(raw).toHaveBeenCalledWith('/opsidata/clients/timer-event-enabled', {
        method: 'POST',
        body: ['active', 'inactive'],
      })
      expect(response.data).toEqual({ active: true, inactive: false })
      expect(response.error).toBeNull()
    })

    it('keeps skipped clients distinct from successful and failed clients', () => {
      expect(
        normalizeActionResults({
          active: { result: null, error: null },
          inactive: { skipped: true, message: 'Timer event inactive' },
          failed: { error: 'Connection failed' },
        }),
      ).toEqual({
        active: { success: true, message: undefined },
        inactive: { success: false, skipped: true, message: 'Timer event inactive' },
        failed: { success: false, message: 'Connection failed' },
      })
    })
  })

  it('returns no question mark when no parameters remain', () => {
    expect(buildQueryString()).toBe('')
    expect(buildQueryString({ filterQuery: undefined })).toBe('')
  })

  it('preserves false, zero, empty strings, and serialized arrays', () => {
    expect(buildQueryString({ includeAbsent: false, page: 0, filterQuery: '', hardwareClass: ['DISK'] })).toBe(
      '?includeAbsent=false&page=0&filterQuery=&hardwareClass=%5B%22DISK%22%5D',
    )
  })
})
