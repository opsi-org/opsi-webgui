<!--
  This file is part of the OPSI-WebGUI application.
  OPSI-WebGUI is the web-based management interface for OPSI.
  https://opsi.org/en/

  Copyright (c) UIB GmbH info@uib.de 2026
  All rights reserved.
  License: AGPL-3.0

  QuickpanelMainView - Quick selection panel for servers and groups.
-->
<template>
  <div class="flex flex-col h-full min-h-0">
    <div class="shrink-0 mb-1.5" data-testid="quickpanel-selection-section">
      <div class="font-heading text-xs !font-semibold !font-sans !normal-case !tracking-normal text-(--color-text) mb-0.5">
        {{ $t('quick.selection') }}
      </div>
      <CoreAppTabsNav v-model="activeTab" :tabs="selectionTabItems" hide-labels />
    </div>
    <div class="flex-1 min-h-0 overflow-hidden" data-testid="quickpanel-tab-content">
      <div v-show="activeTab === 'overview'" class="h-full overflow-y-auto" data-testid="quickpanel-tab-overview">
        <QuickpanelSelectionOverview />
      </div>

      <div v-show="activeTab === 'servers'" class="h-full overflow-y-auto" data-testid="quickpanel-tab-servers">
        <QuickpanelServerSelectionList :active="activeTab === 'servers'" />
      </div>

      <div v-show="activeTab === 'clients'" class="h-full overflow-y-auto" data-testid="quickpanel-tab-clients">
        <QuickpanelGroupSelectionTree group-type="client" :active="activeTab === 'clients'" />
      </div>

      <div v-show="activeTab === 'products'" class="h-full overflow-y-auto" data-testid="quickpanel-tab-products">
        <QuickpanelGroupSelectionTree group-type="product" :active="activeTab === 'products'" />
      </div>
    </div>

    <div class="mt-auto shrink-0 border-t border-(--color-border) pt-1.5 space-y-2.5">
      <div data-testid="quickpanel-quick-actions-section">
        <div class="font-heading text-xs !font-semibold !font-sans !normal-case !tracking-normal text-(--color-text) mb-0.5">
          {{ $t('quick.actions') }}
        </div>
        <div class="flex items-center gap-1.5 flex-nowrap">
          <div data-testid="quickpanel-client-actions">
            <ClientsQuickActionsDropdown :client-ids="selectionStore.selectedClients" compact />
          </div>
          <div data-testid="quickpanel-product-actions">
            <ProductsQuickActionsDropdown :products="[]" compact @applied="() => {}" />
          </div>
          <CoreAppButton
            variant="soft"
            intent="command"
            color="primary"
            size="sm"
            :disabled="selectionStore.selectedClients.length === 0"
            :title="String($t('products.processHelp'))"
            :aria-label="String($t('actions.processRequests'))"
            @click="processActionsOpen = true"
          >
            <CoreAppIcon :name="icons.onDemand" class="w-4 h-4" />
          </CoreAppButton>
        </div>
      </div>

      <div class="border-t border-(--color-border) pt-1.5" data-testid="quickpanel-footer-section">
        <div
          v-if="userStore.readOnly"
          class="mb-2 px-2 py-1.5 rounded bg-(--color-warning-soft-bg) text-(--color-warning-soft-text) text-xs flex items-center gap-1.5 ring-1 ring-inset ring-(--color-warning-soft-ring)"
        >
          <CoreAppIcon :name="icons.warning" class="w-3.5 h-3.5 shrink-0" />
          <span>{{ $t('auth.readOnly') }}</span>
        </div>
        <div class="flex items-center justify-between mb-1.5">
          <p class="text-xs text-(--color-text-muted)">
            {{ $t('users.current') }}: <span class="font-medium">{{ userStore.username }}</span>
          </p>
          <div
            v-if="remainingSeconds > 0"
            data-testid="session-timer"
            class="flex items-center gap-1 text-xs"
            :class="isWarning ? 'text-(--color-warning-soft-text)' : 'text-(--color-text-muted)'"
          >
            <CoreAppIcon :name="icons.clock" class="w-4 h-4" />
            <span>{{ formattedTimeText }}</span>
          </div>
        </div>
        <CoreAppButton
          color="primary"
          variant="outline"
          size="sm"
          class="w-full"
          :loading="loggingOut"
          :disabled="loggingOut"
          @click="handleLogout"
        >
          <CoreAppIcon v-if="!loggingOut" :name="icons.logout" class="w-4 h-4 mr-1" />
          {{ loggingOut ? $t('auth.loggingOut') : $t('auth.logout') }}
        </CoreAppButton>
      </div>
    </div>
  </div>
  <ProductsProcessActionsModal v-model:open="processActionsOpen" :selected-product-ids="selectionStore.selectedProducts" />
</template>
<script setup lang="ts">
  import { useUserStore } from '~/stores/userStore'
  import { useSelectionStore } from '~/stores/selectionStore'
  import { useSessionTimer } from '~/composables/useSessionTimer'

  const icons = useIcons()
  const userStore = useUserStore()
  const selectionStore = useSelectionStore()
  const { callLogout } = useApiHelpers()

  type TabId = 'overview' | 'servers' | 'clients' | 'products'

  const activeTab = ref<TabId>('overview')
  const processActionsOpen = ref(false)

  const selectionTabs = computed(() => [
    {
      id: 'overview' as TabId,
      label: 'dashboard.title',
      icon: icons.list,
      count: totalSelectionCount.value,
    },
    {
      id: 'servers' as TabId,
      label: 'servers.title',
      icon: icons.server,
      count: selectionStore.selectedServers.length,
    },
    {
      id: 'clients' as TabId,
      label: 'clients.title',
      icon: icons.client,
      count: selectionStore.selectedClients.length,
    },
    {
      id: 'products' as TabId,
      label: 'products.title',
      icon: icons.product,
      count: selectionStore.selectedProducts.length,
    },
  ])

  const selectionTabItems = computed(() =>
    selectionTabs.value.map((tab) => ({
      label: $t(tab.label),
      value: tab.id,
      icon: tab.icon,
      tooltip: `${$t(tab.label)}${tab.count > 0 ? ` (${tab.count})` : ''}`,
      count: tab.count,
    })),
  )

  const totalSelectionCount = computed(
    () => selectionStore.selectedServers.length + selectionStore.selectedClients.length + selectionStore.selectedProducts.length,
  )

  const { remainingSeconds, isWarning, formattedTimeText } = useSessionTimer(true)
  const { t: i18nT } = useI18n()
  const loggingOut = ref(false)

  const $t = (key: string) => String(i18nT(key))

  async function handleLogout() {
    loggingOut.value = true
    const currentPath = useRoute().fullPath
    try {
      await callLogout()
    } catch {}
    userStore.logout()
    await navigateTo({ path: '/login', query: { redirect: currentPath } })
    loggingOut.value = false
  }
</script>
