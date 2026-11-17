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
import { effectScope } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useDeploymentStore } from '~/stores/deploymentStore'

const options = { clients: ['client.example.test'], username: 'admin', password: 'secret', type: 'windows' } as const
const deploymentOptions = () => ({ ...options, clients: [...options.clients] })

function deferredResponse() {
  let resolve!: (value: { _data: string; headers: Headers }) => void
  let reject!: (reason: Error) => void
  const promise = new Promise<{ _data: string; headers: Headers }>((res, rej) => {
    resolve = res
    reject = rej
  })
  return {
    promise,
    complete: (output: string) => resolve({ _data: output, headers: new Headers() }),
    fail: (message: string) => reject(new Error(message)),
  }
}

describe('deployment results', () => {
  const request = vi.fn()

  beforeEach(() => {
    setActivePinia(createPinia())
    request.mockReset()
    vi.stubGlobal('useNuxtApp', () => ({ $customFetch: { raw: request } }))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('retains a running request and its output after the initiating view is removed', async () => {
    const response = deferredResponse()
    request.mockReturnValueOnce(response.promise)
    const scope = effectScope()
    const store = useDeploymentStore()
    const input = deploymentOptions()
    const pending = scope.run(() => store.deploy(input))!

    expect(store.open).toBe(true)
    expect(store.running).toBe(true)
    const deployment = store.deployments[0]!
    store.selectedId = deployment.id
    store.open = true
    expect(request).toHaveBeenCalledWith('/opsidata/clients/deploy', { method: 'POST', body: deploymentOptions() })

    store.open = false
    scope.stop()
    input.clients.push('another.example.test')
    expect(store.deployment?.clients).toEqual(['client.example.test'])

    response.complete('Deployment output\nSecond line')
    await expect(pending).resolves.toBe(true)
    expect(store.open).toBe(false)
    expect(store.running).toBe(false)

    const reopened = useDeploymentStore()
    reopened.open = true
    expect(reopened.deployment).toEqual({
      id: deployment.id,
      startedAt: expect.any(Number),
      clients: ['client.example.test'],
      type: 'windows',
      status: 'completed',
      output: 'Deployment output\nSecond line',
      error: '',
    })
    expect(JSON.stringify(store.$state)).not.toContain('secret')
    expect(JSON.stringify(store.$state)).not.toContain('admin')
  })

  it('can reopen a deployment while its request is still running', async () => {
    const response = deferredResponse()
    request.mockReturnValueOnce(response.promise)
    const store = useDeploymentStore()
    const pending = store.deploy(deploymentOptions())

    store.selectedId = store.deployments[0]!.id
    store.open = true
    expect(store.running).toBe(true)
    expect(request).toHaveBeenCalledTimes(1)

    response.complete('Finished')
    await pending
    expect(store.open).toBe(true)
    expect(store.deployment?.output).toBe('Finished')
  })

  it('only includes running requests and failures in the notification list', async () => {
    const store = useDeploymentStore()
    request.mockResolvedValueOnce({ _data: 'Finished', headers: new Headers() })
    await store.deploy(deploymentOptions())
    expect(store.notificationDeployments).toEqual([])
    expect(store.deployment?.output).toBe('Finished')

    request.mockRejectedValueOnce(new Error('Deployment failed'))
    await store.deploy(deploymentOptions())
    const response = deferredResponse()
    request.mockReturnValueOnce(response.promise)
    const pending = store.deploy(deploymentOptions())
    expect(store.notificationDeployments.map(({ status }) => status)).toEqual(['running', 'failed'])

    response.complete('Finished')
    await pending
    expect(store.notificationDeployments.map(({ status }) => status)).toEqual(['failed'])
  })

  it('retains errors returned after the dialog is closed', async () => {
    const response = deferredResponse()
    request.mockReturnValueOnce(response.promise)
    const store = useDeploymentStore()
    const pending = store.deploy(deploymentOptions())
    store.selectedId = store.deployments[0]!.id
    store.open = false

    response.fail('Deployment failed: connection refused')
    await expect(pending).resolves.toBe(false)
    expect(store.open).toBe(false)
    expect(store.deployment?.status).toBe('failed')
    expect(store.deployment?.error).toBe('Deployment failed: connection refused')

    store.open = true
    expect(store.deployment?.error).toBe('Deployment failed: connection refused')
  })

  it('removes one completed result without discarding other results', async () => {
    request.mockResolvedValueOnce({ _data: 'Finished', headers: new Headers() })
    const store = useDeploymentStore()
    await store.deploy(deploymentOptions())
    const firstId = store.deployments[0]!.id
    request.mockResolvedValueOnce({ _data: 'Another result', headers: new Headers() })
    await store.deploy(deploymentOptions())
    store.selectedId = firstId
    store.open = true

    store.clear(firstId)

    expect(store.deployment).toBeNull()
    expect(store.selectedId).toBeNull()
    expect(store.deployments).toHaveLength(1)
    expect(store.deployments[0]?.output).toBe('Another result')
    expect(store.open).toBe(false)
    expect(store.running).toBe(false)
  })

  it('clears completed results but preserves running requests and their detail view', async () => {
    request.mockResolvedValueOnce({ _data: 'Finished', headers: new Headers() })
    const store = useDeploymentStore()
    await store.deploy(deploymentOptions())
    const response = deferredResponse()
    request.mockReturnValueOnce(response.promise)
    const pending = store.deploy(deploymentOptions())
    store.selectedId = store.deployments[0]!.id
    store.open = true

    store.clear()

    expect(store.deployments).toHaveLength(1)
    expect(store.completedCount).toBe(0)
    expect(store.running).toBe(true)
    expect(store.open).toBe(true)
    store.clear(store.deployment!.id)
    expect(store.deployments).toHaveLength(1)
    response.complete('Finished')
    await pending
    expect(store.deployment?.output).toBe('Finished')
    expect(store.completedCount).toBe(1)
  })

  it('collects new runs without losing previous results and does not reopen closed details on completion', async () => {
    request.mockResolvedValueOnce({ _data: 'Previous output', headers: new Headers() })
    const store = useDeploymentStore()
    await store.deploy(deploymentOptions())
    const previousId = store.deployments[0]!.id
    store.open = false
    expect(store.deployment?.output).toBe('Previous output')

    const response = deferredResponse()
    request.mockReturnValueOnce(response.promise)
    const pending = store.deploy({ ...deploymentOptions(), clients: ['next.example.test'], type: 'macos' })
    expect(store.deployments).toHaveLength(2)
    expect(store.deployments[0]?.output).toBe('')
    expect(store.deployments[0]?.clients).toEqual(['next.example.test'])
    expect(store.deployments[0]?.type).toBe('macos')
    expect(store.deployment?.output).toBe('')
    expect(store.open).toBe(true)
    store.open = false

    response.complete('New output')
    await pending
    expect(store.deployments[0]?.output).toBe('New output')
    expect(store.deployment?.output).toBe('New output')
    expect(store.open).toBe(false)
    store.selectedId = previousId
    expect(store.deployment?.output).toBe('Previous output')
  })

  it('updates both results when concurrent requests finish out of order', async () => {
    const first = deferredResponse()
    const second = deferredResponse()
    request.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    const store = useDeploymentStore()
    const firstPending = store.deploy(deploymentOptions())
    const secondPending = store.deploy({ ...deploymentOptions(), clients: ['second.example.test'] })

    second.complete('Latest output')
    await secondPending
    first.complete('Older output')
    await firstPending

    expect(store.deployments.map((deployment) => deployment.id)).toEqual([2, 1])
    expect(store.deployments[0]?.clients).toEqual(['second.example.test'])
    expect(store.deployments.map((deployment) => deployment.output)).toEqual(['Latest output', 'Older output'])
    expect(store.running).toBe(false)
    expect(store.completedCount).toBe(2)
  })

  it('does not restore results after logout resets the store during a request', async () => {
    const response = deferredResponse()
    request.mockReturnValueOnce(response.promise)
    const store = useDeploymentStore()
    const pending = store.deploy(deploymentOptions())
    store.$reset()

    response.complete('Output from a previous session')
    await pending

    expect(store.deployment).toBeNull()
    expect(store.deployments).toEqual([])
    expect(store.open).toBe(false)
  })

  it('starts empty in a new application instance after a full reload', async () => {
    request.mockResolvedValueOnce({ _data: 'Finished', headers: new Headers() })
    await useDeploymentStore().deploy(deploymentOptions())

    setActivePinia(createPinia())
    const reloaded = useDeploymentStore()
    expect(reloaded.deployment).toBeNull()
    expect(reloaded.deployments).toEqual([])
    expect(reloaded.open).toBe(false)
  })

  it('can remove completed results while a different deployment is still running', async () => {
    request.mockResolvedValueOnce({ _data: 'Finished', headers: new Headers() })
    const store = useDeploymentStore()
    await store.deploy(deploymentOptions())
    const completedId = store.deployments[0]!.id
    const response = deferredResponse()
    request.mockReturnValueOnce(response.promise)
    const pending = store.deploy(deploymentOptions())
    store.selectedId = completedId
    store.open = true

    store.clear(completedId)

    expect(store.open).toBe(false)
    expect(store.deployment).toBeNull()
    expect(store.running).toBe(true)
    expect(store.deployments).toHaveLength(1)
    response.complete('Second result')
    await pending
    expect(store.deployments[0]?.output).toBe('Second result')
  })
})
