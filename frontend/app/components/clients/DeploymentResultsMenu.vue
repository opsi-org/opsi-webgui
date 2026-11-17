<!--
  This file is part of the OPSI-WebGUI application.
  OPSI-WebGUI is the web-based management interface for OPSI.
  https://opsi.org/en/

  Copyright (c) UIB GmbH info@uib.de 2026
  All rights reserved.
  License: AGPL-3.0
-->
<template>
  <CoreAppPopover
    v-if="store.notificationDeployments.length"
    v-model:open="listOpen"
    :content="{ align: 'end', side: 'bottom', sideOffset: 8 }"
    :ui="{ content: 'z-50 w-96 max-w-[calc(100vw-1rem)] overflow-hidden' }"
  >
    <CoreAppButton
      variant="ghost"
      color="neutral"
      class="relative h-8 w-8 justify-center p-1.5! text-white hover:bg-white/20 active:bg-white/20! focus:bg-transparent!"
      :aria-label="`${$t('clients.deployment.show')} (${store.notificationDeployments.length})`"
      :aria-expanded="listOpen"
      data-testid="results-toggle"
    >
      <CoreAppIcon
        :name="store.running ? 'i-lucide-loader-circle' : 'i-lucide-inbox'"
        class="size-5"
        :class="{ 'animate-spin motion-reduce:animate-none': store.running }"
      />
      <span
        v-if="store.notificationDeployments.length"
        class="absolute -end-1 -top-1 min-w-4 rounded-full bg-white px-1 text-[10px] leading-4 text-opsi-blue"
        aria-hidden="true"
      >
        {{ store.notificationDeployments.length }}
      </span>
    </CoreAppButton>

    <template #content>
      <section data-testid="results-list" :aria-label="$t('common.results')" class="text-(--color-text)">
        <div class="flex items-center justify-between gap-2 border-b border-(--color-border) p-3">
          <h2 class="m-0 text-sm font-semibold">{{ $t('common.results') }}</h2>
          <CoreAppButton
            intent="dismiss"
            size="xs"
            :disabled="!store.notificationDeployments.some(({ status }) => status === 'failed')"
            data-testid="results-clear-completed"
            @click="store.clear()"
          >
            {{ $t('clients.deployment.clearCompleted') }}
          </CoreAppButton>
        </div>

        <ul
          v-if="store.notificationDeployments.length"
          class="m-0 max-h-[60vh] list-none divide-y divide-(--color-border) overflow-y-auto p-0"
        >
          <li v-for="deployment in store.notificationDeployments" :key="deployment.id" class="flex items-start gap-1 p-1.5">
            <CoreAppButton
              intent="inline"
              class="min-w-0 flex-1 justify-start! p-2! text-left"
              data-testid="deployment-summary"
              :data-deployment-id="deployment.id"
              @click="showDetails(deployment.id)"
            >
              <span class="flex w-full min-w-0 flex-col gap-1">
                <span class="flex flex-wrap items-center justify-between gap-2">
                  <span class="text-xs font-semibold">{{ $t('clients.deployment.title') }}</span>
                  <CoreAppBadge
                    :color="deployment.status === 'failed' ? 'error' : deployment.status === 'running' ? 'info' : 'neutral'"
                    size="xs"
                    variant="subtle"
                  >
                    {{ $t(`clients.deployment.status.${deployment.status}`) }}
                  </CoreAppBadge>
                </span>
                <span class="block truncate text-xs">{{ deployment.clients.join(', ') }}</span>
                <span class="flex items-center justify-between gap-2 text-xs text-(--color-text-muted)">
                  <span>{{ platforms[deployment.type] }}</span>
                  <time :datetime="new Date(deployment.startedAt).toISOString()">
                    {{ new Date(deployment.startedAt).toLocaleString(locale) }}
                  </time>
                </span>
              </span>
            </CoreAppButton>
            <CoreAppButton
              intent="dismiss"
              size="xs"
              icon="i-lucide-x"
              :disabled="deployment.status === 'running'"
              :aria-label="$t('common.close')"
              :title="deployment.status === 'running' ? $t('clients.deployment.running') : undefined"
              data-testid="deployment-summary-remove"
              @click="store.clear(deployment.id)"
            />
          </li>
        </ul>
        <p v-else class="m-0 p-4 text-center text-sm text-(--color-text-muted)">{{ $t('common.noResults') }}</p>
        <p class="m-0 border-t border-(--color-border) p-3 text-xs text-(--color-text-muted)">
          {{ $t('clients.deployment.sessionOnly') }}
        </p>
      </section>
    </template>
  </CoreAppPopover>
</template>

<script setup lang="ts">
  import { useDeploymentStore } from '~/stores/deploymentStore'

  const store = useDeploymentStore()
  const { t: $t, locale } = useI18n()
  const toast = useToast()
  const notifications = new Set<string>()
  const listOpen = ref(false)
  const platforms = { windows: 'Windows', linux: 'Linux', macos: 'macOS' }

  function removeNotification(id: number) {
    const notificationId = `deployment-result-${id}`
    toast.remove(notificationId)
    notifications.delete(notificationId)
  }

  function showDetails(id: number) {
    removeNotification(id)
    listOpen.value = false
    store.selectedId = id
    store.open = true
  }

  watch(
    () => ({
      deployments: store.deployments.map(({ id, status }) => ({ id, status })),
      open: store.open,
      selectedId: store.selectedId,
    }),
    ({ deployments: current, open, selectedId }, { deployments: previous }) => {
      if (store.notificationDeployments.length === 0) listOpen.value = false
      for (const deployment of previous) {
        if (!current.some(({ id }) => id === deployment.id)) removeNotification(deployment.id)
      }
      for (const deployment of current) {
        const wasRunning = previous.some(({ id, status }) => id === deployment.id && status === 'running')
        if (deployment.status === 'completed') {
          if (!open || selectedId !== deployment.id) {
            if (wasRunning) {
              toast.add({
                title: $t('clients.deployment.title'),
                description: $t('clients.deployment.completedToast'),
                icon: 'i-lucide-circle-check',
                color: 'success',
                duration: 5000,
              })
            }
            store.clear(deployment.id)
          }
          continue
        }
        if (deployment.status !== 'failed' || !wasRunning) continue

        const id = `deployment-result-${deployment.id}`
        notifications.add(id)
        toast.add({
          id,
          title: $t('clients.deployment.title'),
          description: $t(`clients.deployment.${deployment.status}`),
          icon: 'i-lucide-circle-alert',
          color: 'error',
          actions: [
            {
              label: $t('clients.deployment.viewResult'),
              color: 'primary',
              variant: 'outline',
              onClick: () => showDetails(deployment.id),
            },
          ],
        })
      }
    },
  )

  onBeforeUnmount(() => {
    for (const id of notifications) toast.remove(id)
  })
</script>
