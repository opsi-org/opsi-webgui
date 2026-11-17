/*
 * This file is part of the OPSI-WebGUI application.
 * OPSI-WebGUI is the web-based management interface for OPSI.
 * https://opsi.org/en/
 *
 * Copyright (c) UIB GmbH info@uib.de 2026
 * All rights reserved.
 * License: AGPL-3.0
 *
 * userStore - Pinia store for user session, authentication, and preferences.
 */
import { defineStore } from 'pinia'
import { useCookie } from 'nuxt/app'
import { useMessageBusStore } from '~/stores/messageBusStore'
import { useDeploymentStore } from '~/stores/deploymentStore'
import { safeLocalStorage } from '~/utils/storage'

const SESSION_EXPIRY_SEC = 60 * 30 // 30 minutes
const SESSION_COOKIE_NAME = 'opsiconfd-session'

export const useUserStore = defineStore('user', {
  persist: {
    key: 'opsi-webgui-user',
    storage: safeLocalStorage,
    pick: ['username', 'usernameUpdated', 'sessionExpiry', 'sessionEndTime'],
  },
  state: () => ({
    username: '',
    usernameUpdated: null as number | null,
    sessionExpiry: SESSION_EXPIRY_SEC,
    sessionEndTime: '',
    errorLoggedOutShown: false,
    globalError: undefined as string | undefined,
    readOnly: false,
    serverWriteAccess: true,
    terminalForbidden: false,
    depotAccessRestricted: false,
    hostGroupAccessRestricted: false,
    productGroupAccessRestricted: false,
    clientCreation: true,
    disabledFeatures: [] as string[],
    healthCounts: {} as Record<string, number>,
    healthWorstCase: 'ok' as string,
  }),
  getters: {
    isUsernameOutdated(s): boolean {
      if (!s.usernameUpdated) return true
      return Date.now() - s.usernameUpdated > 1000 * SESSION_EXPIRY_SEC
    },
    isAuthenticated(s): boolean {
      const sessionCookie = useCookie(SESSION_COOKIE_NAME)
      if (!sessionCookie.value || !s.username) return false
      // Use sessionEndTime (refreshed on every API call via customFetch)
      if (s.sessionEndTime) {
        return new Date(s.sessionEndTime).getTime() > Date.now()
      }
      return !this.isUsernameOutdated
    },
  },
  actions: {
    login(username: string) {
      this.errorLoggedOutShown = false
      this.globalError = undefined
      this.username = username
      this.usernameUpdated = Date.now()
      this.setSession()
    },
    setSession(expiryInSec?: number) {
      const expiry = expiryInSec ?? this.sessionExpiry ?? SESSION_EXPIRY_SEC
      this.sessionExpiry = expiry
      this.sessionEndTime = new Date(Date.now() + expiry * 1000).toISOString()
    },
    logout() {
      useMessageBusStore().disconnect()
      useDeploymentStore().$reset()
      this.username = ''
      this.usernameUpdated = null
      this.sessionEndTime = ''
      this.errorLoggedOutShown = false
    },
    setUserConfiguration(cfg: {
      read_only?: boolean
      server_write_access?: boolean
      terminal_forbidden?: boolean
      depot_access?: boolean
      host_group_access?: boolean
      product_group_access?: boolean
      client_creation?: boolean
      health?: { counts: Record<string, number>; worst_case: string }
    }) {
      this.readOnly = cfg.read_only ?? false
      this.serverWriteAccess = cfg.server_write_access ?? true
      this.terminalForbidden = cfg.terminal_forbidden ?? false
      this.depotAccessRestricted = cfg.depot_access ?? false
      this.hostGroupAccessRestricted = cfg.host_group_access ?? false
      this.productGroupAccessRestricted = cfg.product_group_access ?? false
      this.clientCreation = cfg.client_creation ?? true
      if (cfg.health) {
        this.healthCounts = cfg.health.counts ?? {}
        this.healthWorstCase = cfg.health.worst_case ?? 'ok'
      }
    },
    setErrorLoggedOutShown(val: boolean) {
      this.errorLoggedOutShown = val
    },
    setDisabledFeatures(features: string[]) {
      this.disabledFeatures = features
    },
  },
})
