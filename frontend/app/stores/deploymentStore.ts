/*
 * This file is part of the OPSI-WebGUI application.
 * OPSI-WebGUI is the web-based management interface for OPSI.
 * https://opsi.org/en/
 *
 * Copyright (c) UIB GmbH info@uib.de 2026
 * All rights reserved.
 * License: AGPL-3.0
 */
import { defineStore } from 'pinia'
import { formatApiErrorMessage, useApiHelpers } from '../composables/useApiHelpers'

export type DeploymentType = 'windows' | 'linux' | 'macos'

interface Deployment {
  id: number
  startedAt: number
  clients: string[]
  type: DeploymentType
  status: 'running' | 'completed' | 'failed'
  output: string
  error: string
}

export const useDeploymentStore = defineStore('deployment', {
  state: () => ({
    deployments: [] as Deployment[],
    nextId: 1,
    selectedId: null as number | null,
    open: false,
  }),
  getters: {
    deployment: (state) => state.deployments.find((deployment) => deployment.id === state.selectedId) ?? null,
    notificationDeployments: (state) => state.deployments.filter((deployment) => deployment.status !== 'completed'),
    running: (state) => state.deployments.some((deployment) => deployment.status === 'running'),
    completedCount: (state) => state.deployments.filter((deployment) => deployment.status !== 'running').length,
  },
  actions: {
    async deploy(options: { clients: string[]; username: string; password: string; type: DeploymentType }): Promise<boolean> {
      const { deployClientAgent } = useApiHelpers()
      this.deployments.unshift({
        id: this.nextId++,
        startedAt: Date.now(),
        clients: [...options.clients],
        type: options.type,
        status: 'running',
        output: '',
        error: '',
      })
      const deployment = this.deployments[0]!
      this.selectedId = deployment.id
      this.open = true

      try {
        const response = await deployClientAgent({ ...options, clients: [...options.clients] })
        if (response.error) throw response.error
        deployment.output = response.data ?? ''
        deployment.status = 'completed'
        return true
      } catch (error) {
        deployment.error = formatApiErrorMessage(error)
        deployment.status = 'failed'
        return false
      }
    },
    clear(id?: number) {
      this.deployments = this.deployments.filter(
        (deployment) => deployment.status === 'running' || (id !== undefined && deployment.id !== id),
      )
      if (!this.deployment) {
        this.selectedId = null
        this.open = false
      }
    },
  },
})
