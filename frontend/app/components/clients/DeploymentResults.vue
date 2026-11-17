<!--
  This file is part of the OPSI-WebGUI application.
  OPSI-WebGUI is the web-based management interface for OPSI.
  https://opsi.org/en/

  Copyright (c) UIB GmbH info@uib.de 2026
  All rights reserved.
  License: AGPL-3.0
-->
<template>
  <!-- Keep this portal mounted before page dialogs so navigation guards can appear above it. -->
  <CoreAppModal
    v-model:open="store.open"
    :title="$t('clients.deployment.title')"
    :description="$t('clients.deployment.retention')"
    :close="{ 'aria-label': $t(store.deployment?.status === 'completed' ? 'common.close' : 'clients.deployment.background') }"
    :close-icon="store.deployment?.status === 'completed' ? 'i-lucide-x' : 'i-lucide-minus'"
    :dismissible="true"
    :ui="{ content: 'w-[94vw] max-w-4xl max-h-[84vh]', body: 'overflow-y-auto' }"
  >
    <template #body>
      <template v-if="store.deployment">
        <p class="mb-2 text-sm wrap-break-word">{{ store.deployment.clients.join(', ') }}</p>
        <p class="mb-3 text-sm" role="status" aria-live="polite">{{ statusText }}</p>
        <CoreAppAlertInline
          v-if="store.deployment.error"
          color="error"
          :title="$t('common.error')"
          :description="store.deployment.error"
          :compact="false"
          class="mb-3 whitespace-pre-wrap wrap-break-word"
        />
        <pre
          v-if="store.deployment.output"
          tabindex="0"
          role="region"
          :aria-label="$t('clients.deployment.output')"
          class="max-h-[45vh] overflow-auto rounded bg-(--color-background) p-3 text-xs whitespace-pre-wrap wrap-break-word"
          >{{ store.deployment.output }}</pre>
        <p v-else-if="store.deployment.status !== 'running' && !store.deployment.error" class="text-sm text-(--color-text-muted)">
          {{ $t('clients.deployment.noOutput') }}
        </p>
      </template>
    </template>
    <template #footer>
      <div v-if="store.deployment" class="flex w-full justify-end gap-2">
        <CoreAppButton
          intent="dismiss"
          :disabled="store.deployment.status === 'running'"
          :title="store.deployment.status === 'running' ? $t('clients.deployment.running') : undefined"
          data-testid="deployment-remove"
          @click="store.clear(store.deployment.id)"
        >
          {{ $t('common.close') }}
        </CoreAppButton>
        <CoreAppButton
          v-if="store.deployment.status !== 'completed'"
          intent="dismiss"
          icon="i-lucide-minus"
          data-testid="deployment-background"
          @click="store.open = false"
        >
          {{ $t('clients.deployment.background') }}
        </CoreAppButton>
      </div>
    </template>
  </CoreAppModal>
</template>

<script setup lang="ts">
  import { useDeploymentStore } from '~/stores/deploymentStore'

  const store = useDeploymentStore()
  const { t: $t } = useI18n()
  const statusText = computed(() => (store.deployment ? $t(`clients.deployment.${store.deployment.status}`) : ''))
</script>
