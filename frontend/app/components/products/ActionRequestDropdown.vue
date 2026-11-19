<!--
  This file is part of the OPSI-WebGUI application.
  OPSI-WebGUI is the web-based management interface for OPSI.
  https://opsi.org/en/

  Copyright (c) UIB GmbH info@uib.de 2026
  All rights reserved.
  License: AGPL-3.0

  ProductsActionRequestDropdown - Dropdown for selecting product action requests.
-->
<template>
  <div v-if="mode === 'header'" class="flex items-center gap-1 w-full" @click.stop>
    <CoreAppSelectMenu
      v-if="hasClientsSelected && hasProductsSelected"
      :items="bulkActionItems"
      :model-value="selectedBulkAction"
      open-on-hover
      borderless
      no-caret
      size="xs"
      class="flex-1 min-w-0"
      :aria-label="`${selectedBulkActionLabel}: ${$t('actions.request')}`"
      @update:model-value="handleBulkActionSelect"
    >
      <span
        class="inline-flex items-center justify-between gap-1 w-full px-1.5! text-[0.6875rem]! font-medium tracking-wide"
        :class="bulkActionTriggerClass"
      >
        <span class="truncate">{{ selectedBulkActionLabel }}</span>
        <CoreAppIcon :name="icons.chevronDown" class="w-3 h-3 shrink-0" />
      </span>
      <template #item="{ item }">
        <span class="block w-full rounded px-2 py-1 text-xs font-medium" :class="getRequestMenuItemClass(menuItemValue(item))">
          {{ getRequestSelectLabel(menuItemValue(item)) }}
        </span>
      </template>
    </CoreAppSelectMenu>
    <span v-else class="flex-1 min-w-0 truncate text-left text-[0.6875rem] font-medium tracking-wide text-(--color-text-muted)">
      {{ $t('actions.request') }}
    </span>
    <CoreAppIcon
      v-if="sortColumn === 'actionRequest'"
      :name="sortDirection === 'asc' ? icons.sortAsc : icons.sortDesc"
      class="w-2 h-2 shrink-0"
    />
    <CoreAppIcon v-else :name="icons.sort" class="w-2 h-2 opacity-80 shrink-0" />
  </div>

  <div v-else class="flex items-center gap-1">
    <CoreAppTooltipTable v-if="isMixed && disabled" :title="productId" :rows="mixedTooltipRows">
      <CoreAppBadge color="warning" variant="subtle" size="xs" class="gap-1 cursor-help">
        <CoreAppIcon :name="icons.unequal" class="w-3 h-3" />
      </CoreAppBadge>
    </CoreAppTooltipTable>
    <template v-else-if="!disabled">
      <CoreAppSelectMenu
        v-model="selectedRequest"
        data-testid="product-action-request"
        :items="requestItems"
        size="xs"
        class="min-w-24"
        :class="requestColorClass"
        open-on-hover
        :aria-label="`${currentLabel}: ${$t('actions.request')}`"
        @update:model-value="handleChange"
      >
        <span class="truncate">{{ currentLabel }}</span>
      </CoreAppSelectMenu>
      <CoreAppTooltipTable v-if="isMixed" :title="productId" :rows="mixedTooltipRows">
        <CoreAppBadge color="warning" variant="subtle" size="xs" class="gap-1 cursor-help shrink-0">
          <CoreAppIcon :name="icons.unequal" class="w-3 h-3" />
        </CoreAppBadge>
      </CoreAppTooltipTable>
    </template>
    <CoreAppStatusBadge v-else :status="currentRequestStatus" :label="currentLabel" size="xs" variant="soft" />
    <span
      v-if="hasChanged || hasPendingChange"
      class="w-1.5 h-1.5 rounded-full bg-(--color-warning) shrink-0"
      :title="$t('unsaved.changes')"
    />
  </div>
</template>

<script setup lang="ts">
  import { getActionRequestColorClass, getActionRequestStatus, type ActionRequestStatus } from '~/utils/actionRequest'

  interface Props {
    mode?: 'row' | 'header'
    productId?: string
    currentRequest?: string
    availableActions?: string[]
    disabled?: boolean
    requestDetails?: string[]
    selectedClients?: string[] | null
    pendingRequest?: string
    hasClientsSelected?: boolean
    hasProductsSelected?: boolean
    sortColumn?: string
    sortDirection?: 'asc' | 'desc'
  }

  const props = withDefaults(defineProps<Props>(), {
    mode: 'row',
    disabled: false,
    availableActions: () => [],
    hasClientsSelected: false,
    hasProductsSelected: false,
  })

  const emit = defineEmits<{
    change: [request: string]
    apply: [actionRequest: string]
  }>()

  const icons = useIcons()
  const { t: $t } = useI18n()

  const bulkActionOptions = ['none', 'setup', 'uninstall', 'update', 'always', 'once', 'custom']

  function menuItemValue(item: unknown): string {
    return String((item as { value?: unknown })?.value ?? item ?? 'none')
  }

  function normalizeRequest(value?: string | null): string {
    const normalized = (value || 'none').toLowerCase()
    return normalized || 'none'
  }

  function getRequestStatus(value?: string | null): ActionRequestStatus {
    return getActionRequestStatus(value)
  }

  function getRequestMenuItemClass(value?: string | null): string {
    return getActionRequestColorClass(value) || 'bg-(--color-surface)! text-(--color-text)!'
  }

  function getRequestLabel(value?: string | null): string {
    switch (normalizeRequest(value)) {
      case 'none':
        return '—'
      default:
        return normalizeRequest(value)
    }
  }

  function getRequestSelectLabel(value?: string | null): string {
    switch (normalizeRequest(value)) {
      case 'mixed':
        return String($t('common.mixed'))
      case 'none':
        return `— ${String($t('common.none')).toLowerCase()} —`
      default:
        return normalizeRequest(value)
    }
  }

  const isMixed = computed(() => {
    if (normalizeRequest(props.currentRequest) === 'mixed') return true
    if (!props.requestDetails || props.requestDetails.length <= 1) return false
    const unique = [...new Set(props.requestDetails.map((r) => r?.toLowerCase() || 'none'))]
    return unique.length > 1
  })

  const hasPendingChange = computed(() => {
    if (!props.pendingRequest) return false
    const orig = props.currentRequest || 'none'
    return props.pendingRequest !== orig
  })

  const mixedTooltipRows = computed(() => {
    if (!props.requestDetails) return []
    const clients = props.selectedClients || []
    if (clients.length > 0 && clients.length === props.requestDetails.length) {
      return [
        { key: `── ${String($t('clients.title'))} ──`, value: '' },
        ...clients.map((c, i) => ({
          key: c,
          value: '',
          badge: getRequestLabel(props.requestDetails![i]),
          badgeColor: getRequestStatus(props.requestDetails![i]),
        })),
      ]
    }
    const counts: Record<string, number> = {}
    props.requestDetails.forEach((r) => {
      const key = r?.toLowerCase() || 'none'
      counts[key] = (counts[key] || 0) + 1
    })
    return [
      { key: `── ${String($t('actions.request'))} ──`, value: '' },
      ...Object.entries(counts).map(([k, v]) => ({
        key: getRequestSelectLabel(k),
        value: String(v),
        badge: getRequestLabel(k),
        badgeColor: getRequestStatus(k),
      })),
    ]
  })

  const defaultActions = ['none', 'setup', 'uninstall', 'update', 'always', 'once', 'custom']

  const requestItems = computed(() => {
    const actions = props.availableActions.length > 0 ? ['none', ...props.availableActions] : defaultActions
    return [...new Set(actions)].map((a) => ({
      label: getRequestSelectLabel(a),
      value: a,
    }))
  })

  const bulkActionItems = computed(() =>
    bulkActionOptions.map((action) => ({
      label: getRequestSelectLabel(action),
      value: action,
    })),
  )

  const originalRequest = ref(props.currentRequest || 'none')
  const selectedRequest = ref(props.currentRequest || 'none')
  const selectedBulkAction = ref('')

  const hasChanged = computed(() => selectedRequest.value !== originalRequest.value)

  const currentLabel = computed(() => {
    const option = requestItems.value.find((o) => o.value === selectedRequest.value)
    return option?.label || getRequestSelectLabel(selectedRequest.value)
  })

  const currentRequestStatus = computed(() => getRequestStatus(selectedRequest.value))

  const requestColorClass = computed(() => {
    return getActionRequestColorClass(selectedRequest.value)
  })

  const selectedBulkActionLabel = computed(() =>
    selectedBulkAction.value ? getRequestSelectLabel(selectedBulkAction.value) : $t('actions.request'),
  )

  const bulkActionTriggerClass = computed(() => getActionRequestColorClass(selectedBulkAction.value) || 'text-(--color-text)')

  function handleChange(value: string) {
    emit('change', value)
  }

  function handleBulkActionSelect(value: unknown) {
    const action = menuItemValue(value)
    if (!action) return
    selectedBulkAction.value = action
    emit('apply', action)
  }

  function resetToOriginal() {
    selectedRequest.value = originalRequest.value
  }

  watch(
    () => props.currentRequest,
    (newVal) => {
      originalRequest.value = newVal || 'none'
      selectedRequest.value = newVal || 'none'
    },
  )

  watch(
    () => props.pendingRequest,
    (newVal) => {
      if (newVal !== undefined) {
        selectedRequest.value = newVal
      } else {
        selectedRequest.value = originalRequest.value
      }
    },
  )

  defineExpose({ hasChanged, resetToOriginal })
</script>
