<!--
  This file is part of the OPSI-WebGUI application.
  OPSI-WebGUI is the web-based management interface for OPSI.
  https://opsi.org/en/

  Copyright (c) UIB GmbH info@uib.de 2026
  All rights reserved.
  License: AGPL-3.0

  ProductsPropertiesForm - Form for editing product property values.
-->
<template>
  <div class="flex flex-col h-full min-h-0 opsi-compact-page opsi-dense-form">
    <div v-if="loading" class="py-8 flex justify-center">
      <CoreAppLoadingSpinner />
    </div>

    <CoreAppEmptyState v-else-if="properties.length === 0" :icon="icons.config" :message="String($t('common.noData'))" />

    <template v-else>
      <div class="flex-1 min-h-0 overflow-y-auto bg-(--color-background)">
        <div
          class="space-y-0 min-h-full bg-(--color-background) md:grid md:grid-cols-[minmax(40%,max-content)_minmax(min(3rem,40%),1fr)] md:gap-x-1 md:content-start"
        >
          <div
            v-for="prop in visibleProperties"
            :key="prop.propertyId"
            class="form-row flex flex-col md:grid md:col-span-2 md:grid-cols-subgrid items-start md:items-center gap-y-0.5 gap-x-1 min-h-8 transition-colors"
            :class="changedPropertyIds.has(prop.propertyId) ? 'bg-(--color-changed-bg)' : 'hover:bg-(--color-surface-hover)'"
          >
            <div
              class="min-w-0 w-full flex items-center gap-1 px-1.5 py-0.5 rounded bg-(--color-surface-hover) md:bg-transparent md:px-0 md:py-0 group/paramrow"
            >
              <span
                class="min-w-0 text-sm break-all select-text"
                :class="{
                  italic: isDepotValueDifferentFromDefault(prop),
                  'font-medium md:font-normal': !hasClientValueDifferentFromDepot(prop),
                }"
                :style="{ fontWeight: hasClientValueDifferentFromDepot(prop) ? 650 : undefined }"
              >
                {{ prop.propertyId }}
              </span>
              <span v-if="changedPropertyIds.has(prop.propertyId)" class="inline-flex items-center text-(--color-changed-text)">
                <CoreAppIcon :name="icons.pencilSquare" class="w-3 h-3" />
              </span>
              <span
                class="flex items-center shrink-0 w-14 opacity-0 group-hover/paramrow:opacity-100 group-focus-within/paramrow:opacity-100 transition-opacity"
              >
                <CoreAppButton
                  size="xs"
                  :icon="clipboard.isCopied(prop.propertyId) ? icons.check : icons.copy"
                  variant="ghost"
                  :color="clipboard.isCopied(prop.propertyId) ? 'success' : 'neutral'"
                  class="shrink-0 size-7 justify-center p-1"
                  :title="String(clipboard.isCopied(prop.propertyId) ? $t('common.copied') : $t('common.copy'))"
                  :aria-label="`${String($t('common.copy'))} ${prop.propertyId}`"
                  @click="copyToClipboard(prop.propertyId)"
                />
                <CoreAppTooltipTable v-if="getPropertyTooltipRows(prop).length > 0" :rows="getPropertyTooltipRows(prop)">
                  <CoreAppButton
                    size="xs"
                    :icon="icons.info"
                    variant="ghost"
                    color="neutral"
                    class="shrink-0 size-7 justify-center p-1"
                    :aria-label="`${String($t('common.info'))} ${prop.propertyId}`"
                  />
                </CoreAppTooltipTable>
              </span>
            </div>

            <div class="w-full flex items-center gap-1 min-w-0">
              <CoreAppPropertyFormItem
                :model-value="prop._value"
                size="xs"
                :type="prop.type === 'BoolProductProperty' ? 'bool' : 'unicode'"
                :possible-values="prop.allValues || []"
                :multi-value="prop.multiValue"
                :editable="prop.editable"
                :password="isPasswordProperty(prop.propertyId)"
                :mixed="isMixedValue(prop)"
                :aria-label="prop.propertyId"
                :configId="prop.propertyId"
                @update:model-value="(v: unknown) => handlePropertyChange(prop, v as EditablePropertyValue)"
              />

              <CoreAppButton
                v-if="changedPropertyIds.has(prop.propertyId)"
                size="xs"
                variant="ghost"
                color="neutral"
                :icon="icons.x"
                :title="$t('common.discard')"
                @click="discardSingleProperty(prop.propertyId)"
                intent="destructive"
              />
            </div>
          </div>
          <div v-if="hasMore" ref="loadMoreSentinel" class="flex items-center justify-center py-1.5 md:col-span-2">
            <span class="text-xs text-(--color-text-muted) animate-pulse">{{ $t('common.loading') }}…</span>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
  import { useIntersectionObserver } from '@vueuse/core'
  import type { EditableProductProperty, EditablePropertyValue } from '~/types'

  interface Props {
    properties: EditableProductProperty[]
    loading?: boolean
    externalFilter?: string
    depotMode?: boolean
  }

  const props = withDefaults(defineProps<Props>(), {
    loading: false,
    externalFilter: '',
    depotMode: false,
  })

  const emit = defineEmits<{
    'update:property': [propertyId: string, value: EditablePropertyValue]
    'discard:property': [propertyId: string]
  }>()

  const MIXED_MARKER = '___MIXED___'

  const icons = useIcons()
  const { t: $t } = useI18n()
  const clipboard = useClipboard()

  const filteredProperties = computed(() => {
    const q = (props.externalFilter || '').trim().toLowerCase()
    if (!q) return props.properties
    return props.properties.filter((p) => p.propertyId.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q))
  })

  const RENDER_BATCH = 40
  const renderLimit = ref(RENDER_BATCH)
  const visibleProperties = computed(() => filteredProperties.value.slice(0, renderLimit.value))
  const hasMore = computed(() => renderLimit.value < filteredProperties.value.length)
  const loadMoreSentinel = ref<HTMLElement | null>(null)

  watch(
    () => filteredProperties.value.length,
    () => {
      renderLimit.value = RENDER_BATCH
    },
  )

  useIntersectionObserver(loadMoreSentinel, ([entry]) => {
    if (entry?.isIntersecting && hasMore.value) {
      renderLimit.value = Math.min(renderLimit.value + RENDER_BATCH, filteredProperties.value.length)
    }
  })

  const changedPropertyIds = computed(() => {
    const ids = new Set<string>()
    for (const prop of props.properties) {
      if (JSON.stringify(prop._value) !== JSON.stringify(prop._originalValue)) {
        ids.add(prop.propertyId)
      }
    }
    return ids
  })

  function isMixedValue(prop: EditableProductProperty): boolean {
    return prop._value === MIXED_MARKER || prop._originalValue === MIXED_MARKER
  }

  function isDepotValueDifferentFromDefault(prop: EditableProductProperty): boolean {
    if (!props.depotMode) return prop.anyDepotDifferentFromDefault

    const defaults = Object.values(prop.defaultDetails || {})
    if (defaults.length === 0) return prop.anyDepotDifferentFromDefault

    const currentValue = Array.isArray(prop._value) ? prop._value : [prop._value]
    return defaults.some((defaultValue) => JSON.stringify(currentValue) !== JSON.stringify(defaultValue))
  }

  function hasClientValueDifferentFromDepot(prop: EditableProductProperty): boolean {
    if (props.depotMode) return false

    const clientDepotDetails = prop.clientDepotDetails
    if (!clientDepotDetails) return prop.anyClientDifferentFromDepot

    if (prop._value === MIXED_MARKER) {
      return Object.entries(prop.clients).some(([clientId, clientValue]) => {
        const depotId = clientDepotDetails[clientId]
        const depotValue = depotId ? prop.depots[depotId] : undefined
        return depotValue !== undefined && JSON.stringify(clientValue) !== JSON.stringify(depotValue)
      })
    }

    const currentValue = Array.isArray(prop._value) ? prop._value : [prop._value]
    return Object.keys(prop.clients).some((clientId) => {
      const depotId = clientDepotDetails[clientId]
      const depotValue = depotId ? prop.depots[depotId] : undefined
      return depotValue !== undefined && JSON.stringify(currentValue) !== JSON.stringify(depotValue)
    })
  }

  function isPasswordProperty(propertyId: string): boolean {
    const id = propertyId.toLowerCase()
    return ['password', 'secret', 'passwd'].some((marker) => id.includes(marker))
  }

  function getPropertyTooltipRows(prop: EditableProductProperty): Array<{ key: string; value: string }> {
    const rows: Array<{ key: string; value: string }> = []
    rows.push({
      key: String($t('common.type')),
      value: `${prop.type === 'BoolProductProperty' ? 'Bool' : 'Text'}${prop.multiValue ? ' (multi)' : ''}${prop.editable ? ' (editable)' : ''}`,
    })
    if (prop.description) rows.push({ key: String($t('common.description')), value: prop.description })
    if (prop.default && prop.default.length > 0) {
      rows.push({ key: String($t('common.default')), value: prop.default.join(', ') })
    }
    if (prop.allValues && prop.allValues.length > 0) {
      rows.push({ key: String($t('common.values')), value: prop.allValues.map(String).join(', ') })
    }
    if (prop.anyDepotDifferentFromDefault) rows.push({ key: String($t('common.note')), value: String($t('products.depotDiffNote')) })
    if (hasClientValueDifferentFromDepot(prop)) {
      rows.push({ key: String($t('common.note')), value: String($t('products.clientDiffNote')) })
    }
    return rows
  }

  function handlePropertyChange(prop: EditableProductProperty, value: EditablePropertyValue) {
    emit('update:property', prop.propertyId, value)
  }

  async function copyToClipboard(text: string) {
    await clipboard.copy(text)
  }

  function discardSingleProperty(propertyId: string) {
    emit('discard:property', propertyId)
  }
</script>
<style scoped></style>
