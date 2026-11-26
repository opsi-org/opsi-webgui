<!--
  This file is part of the OPSI-WebGUI application.
  OPSI-WebGUI is the web-based management interface for OPSI.
  https://opsi.org/en/

  Copyright (c) UIB GmbH info@uib.de 2026
  All rights reserved.
  License: AGPL-3.0

  HostsCreateConfigModal - Shared modal for creating host/server configurations.
-->
<template>
  <CoreAppModal v-model:open="open" :dismissible="true">
    <template #content>
      <CoreAppCard
        class="min-w-96 max-h-[calc(100dvh-2rem)] min-h-0"
        :ui="{
          root: 'flex flex-col min-h-0',
          header: 'shrink-0',
          body: 'flex-1 min-h-0 overflow-y-auto overscroll-contain',
          footer: 'shrink-0',
        }"
      >
        <template #header>
          <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-3">
              <CoreAppIcon :name="icons.add" class="w-5 h-5" />
              <h3 class="text-sm font-heading uppercase tracking-wide text-(--color-text) m-0">
                {{ isEditMode ? $t('config.edit') : $t('config.create') }}
              </h3>
            </div>
            <CoreAppButton
              variant="ghost"
              color="neutral"
              size="xs"
              :icon="icons.x"
              :aria-label="String($t('common.close'))"
              @click="handleClose"
            />
          </div>
        </template>
        <div
          role="region"
          ref="configurationForm"
          tabindex="0"
          :aria-label="String($t('config.title'))"
          class="space-y-4 focus-visible:outline-none"
          @focusin="ensureFocusedFieldVisible"
        >
          <div
            v-if="configurationModeError || hasStagedPossibleValueRemovals || createConfigError"
            ref="configurationAlerts"
            data-testid="configuration-alerts"
            class="sticky top-0 z-20 -mt-3 space-y-2 pb-4 sm:-mt-5"
          >
            <CoreAppAlertInline
              v-if="configurationModeError"
              color="warning"
              :title="$t('common.error')"
              :description="configurationModeError"
              variant="subtle"
              :style="{ backgroundColor: 'color-mix(in srgb, var(--color-warning) 12%, var(--color-surface-elevated))' }"
              closable
              @close="configurationModeError = null"
            />
            <CoreAppAlertInline
              v-if="hasStagedPossibleValueRemovals"
              color="info"
              :title="$t('common.info')"
              :description="$t('config.possibleValueChangesStaged')"
              variant="subtle"
              :style="{ backgroundColor: 'color-mix(in srgb, var(--color-info) 12%, var(--color-surface-elevated))' }"
            />
            <CoreAppAlertInline
              v-if="createConfigError"
              color="error"
              :title="$t('common.error')"
              :description="createConfigError"
              variant="subtle"
              :style="{ backgroundColor: 'color-mix(in srgb, var(--color-error) 12%, var(--color-surface-elevated))' }"
              closable
              @close="createConfigError = null"
            />
          </div>
          <div>
            <span class="block text-sm font-medium mb-1">{{ $t('config.id') }} *</span>
            <CoreAppInput
              v-model="newConfig.configId"
              :placeholder="String($t('config.idPlaceholder'))"
              :aria-label="String($t('config.id'))"
              :disabled="isEditMode"
              size="sm"
            />
          </div>
          <div>
            <span class="block text-sm font-medium mb-1">{{ $t('common.description') }}</span>
            <CoreAppInput v-model="newConfig.description" :aria-label="String($t('common.description'))" size="sm" />
          </div>
          <div>
            <span class="block text-sm font-medium mb-1">{{ $t('common.type') }}</span>
            <CoreAppSelectMenu
              :model-value="newConfig.type"
              :items="configTypeOptions"
              :aria-label="String($t('common.type'))"
              size="sm"
              open-on-hover
              @update:model-value="handleConfigTypeChange"
            />
          </div>
          <div class="flex flex-wrap items-center gap-4">
            <span v-if="newConfig.type === 'UnicodeConfig'" class="flex items-center gap-2 text-sm">
              <CoreAppCheckbox
                :model-value="newConfig.multiValue"
                size="sm"
                :aria-label="String($t('config.multiValue'))"
                @update:model-value="handleMultiValueChange"
              />
              {{ $t('config.multiValue') }}
            </span>
            <span class="flex items-center gap-2 text-sm">
              <CoreAppCheckbox v-model="newConfig.editable" :aria-label="String($t('common.editable'))" size="sm" />
              {{ $t('common.editable') }}
            </span>
          </div>
          <div v-if="newConfig.type === 'UnicodeConfig'">
            <span class="block text-sm font-medium mb-1">{{ $t('common.values') }}</span>
            <p class="m-0 mb-2 text-xs text-(--color-text-muted)">{{ $t('config.defaultSelectionHint') }}</p>
            <div v-if="newConfig.multiValue && newConfig.defaultValues.length > 0" class="flex justify-end mb-1">
              <CoreAppButton
                type="button"
                size="xs"
                variant="ghost"
                color="neutral"
                intent="inline"
                :icon="icons.x"
                @click="clearMultiDefaults"
              >
                {{ $t('common.clearSelection') }}
              </CoreAppButton>
            </div>
            <div
              v-if="newConfig.possibleValues.length > 0"
              role="region"
              tabindex="0"
              :aria-label="String($t('common.values'))"
              class="space-y-1 mb-2 max-h-48 overflow-y-auto overscroll-contain rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--color-primary) focus-visible:ring-offset-1"
            >
              <span v-if="!newConfig.multiValue" class="flex items-center gap-2 text-sm">
                <CoreAppRadio
                  class="flex-1 min-w-0"
                  :model-value="singleDefaultValue"
                  value=""
                  name="unicode-default-value"
                  :label="String($t('config.noDefault'))"
                  @update:model-value="setSingleDefault"
                />
              </span>
              <div
                v-for="(val, idx) in newConfig.possibleValues"
                :key="idx"
                class="flex items-center gap-2 py-1 px-2 rounded border border-(--color-border) bg-(--color-surface-elevated) w-full"
              >
                <CoreAppCheckbox
                  v-if="newConfig.multiValue"
                  :model-value="newConfig.defaultValues.includes(val)"
                  size="sm"
                  :aria-label="String($t('config.defaultValueFor', { value: val }))"
                  @update:model-value="(selected: boolean | 'indeterminate') => setMultiDefault(val, selected)"
                />
                <CoreAppRadio
                  v-else
                  class="flex-1 min-w-0"
                  :model-value="singleDefaultValue"
                  :value="val"
                  name="unicode-default-value"
                  size="sm"
                  @update:model-value="setSingleDefault"
                >
                  <span
                    role="region"
                    tabindex="0"
                    :aria-label="String($t('config.possibleValueContent', { value: val }))"
                    class="block flex-1 min-w-0 max-h-24 overflow-y-auto overscroll-contain whitespace-pre-wrap break-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--color-primary) focus-visible:ring-offset-1"
                  >
                    {{ val }}
                  </span>
                </CoreAppRadio>
                <div
                  v-if="newConfig.multiValue"
                  role="region"
                  tabindex="0"
                  :aria-label="String($t('config.possibleValueContent', { value: val }))"
                  class="flex-1 min-w-0 max-h-24 overflow-y-auto overscroll-contain text-sm whitespace-pre-wrap break-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--color-primary) focus-visible:ring-offset-1"
                >
                  {{ val }}
                </div>
                <CoreAppButton
                  v-if="canEditPossibleValues"
                  type="button"
                  variant="ghost"
                  intent="destructive"
                  size="xs"
                  class="p-0! transition-colors shrink-0"
                  :aria-label="String($t('config.removePossibleValue', { value: val }))"
                  :title="String($t('config.removePossibleValue', { value: val }))"
                  @click="requestPossibleValueRemoval(val)"
                >
                  <CoreAppIcon :name="icons.x" class="w-3 h-3" />
                </CoreAppButton>
              </div>
            </div>
            <div v-if="canEditPossibleValues" class="flex items-end gap-1">
              <CoreAppTextarea
                v-model="newPossibleValue"
                :placeholder="$t('config.possibleValuePlaceholder')"
                :aria-label="String($t('config.addPossibleValue'))"
                :rows="3"
                size="sm"
                class="flex-1"
              />
              <CoreAppButton
                size="sm"
                variant="outline"
                color="primary"
                :icon="icons.add"
                :aria-label="String($t('config.addPossibleValue'))"
                :disabled="!newPossibleValue.trim()"
                @click="addPossibleValue"
              />
            </div>
          </div>
          <div v-if="newConfig.type === 'BoolConfig'">
            <span class="block text-sm font-medium mb-1">{{ $t('products.defaultValues') }}</span>
            <CoreAppSelectMenu
              v-model="newConfig.boolDefault"
              :items="[
                { label: 'true', value: 'true' },
                { label: 'false', value: 'false' },
              ]"
              :aria-label="String($t('products.defaultValues'))"
              size="sm"
            />
          </div>
        </div>
        <template #footer>
          <div class="flex gap-2 justify-end">
            <CoreAppButton variant="ghost" color="neutral" @click="handleClose">{{ $t('common.cancel') }} </CoreAppButton>
            <CoreAppButton color="primary" :loading="creatingConfig" :disabled="!newConfig.configId.trim()" @click="handleSubmitConfig">{{
              isEditMode ? $t('common.save') : $t('common.create')
            }}</CoreAppButton>
          </div>
        </template>
      </CoreAppCard>
    </template>
  </CoreAppModal>
  <CoreAppModal v-model:open="showTypeChangeConfirmation" :title="$t('config.typeChangeTitle')">
    <template #body>
      <p class="m-0">{{ $t('config.typeChangeConfirm', { configId: newConfig.configId }) }}</p>
    </template>
    <template #footer>
      <div class="flex justify-end gap-2">
        <CoreAppButton intent="dismiss" @click="cancelConfigTypeChange">{{ $t('common.cancel') }}</CoreAppButton>
        <CoreAppButton color="primary" variant="solid" @click="confirmConfigTypeChange">{{ $t('common.ok') }}</CoreAppButton>
      </div>
    </template>
  </CoreAppModal>
  <CoreAppModal v-model:open="showMultiValueChangeConfirmation" :title="$t('config.multiValueChangeTitle')">
    <template #body>
      <p class="m-0">{{ $t('config.multiValueChangeConfirm', { configId: newConfig.configId }) }}</p>
    </template>
    <template #footer>
      <div class="flex justify-end gap-2">
        <CoreAppButton intent="dismiss" @click="cancelMultiValueChange">{{ $t('common.cancel') }}</CoreAppButton>
        <CoreAppButton color="primary" variant="solid" @click="confirmMultiValueChange">{{ $t('common.ok') }}</CoreAppButton>
      </div>
    </template>
  </CoreAppModal>
</template>

<script setup lang="ts">
  import { formatApiErrorMessage } from '~/composables/useApiHelpers'

  interface ConfigDefinition {
    configId: string
    type: 'UnicodeConfig' | 'BoolConfig'
    description?: string
    possibleValues?: unknown[]
    defaultValues?: unknown[]
    value?: unknown
    multiValue: boolean
    editable: boolean
  }

  const open = defineModel<boolean>('open', { default: false })
  const props = withDefaults(
    defineProps<{
      config?: ConfigDefinition | null
      canRemovePossibleValues?: boolean
    }>(),
    {
      config: null,
      canRemovePossibleValues: false,
    },
  )

  const emit = defineEmits<{
    created: []
    updated: []
  }>()

  const icons = useIcons()
  const { t: $t } = useI18n()
  const { createConfig, updateConfig } = useApiHelpers()

  const creatingConfig = ref(false)
  const createConfigError = ref<string | null>(null)
  const configurationModeError = ref<string | null>(null)
  const configurationAlerts = ref<HTMLElement | null>(null)
  const configurationForm = ref<HTMLElement | null>(null)
  const newPossibleValue = ref('')
  const showTypeChangeConfirmation = ref(false)
  const pendingConfigType = ref<'UnicodeConfig' | 'BoolConfig' | null>(null)
  const showMultiValueChangeConfirmation = ref(false)
  const pendingMultiValue = ref<boolean | null>(null)
  const isEditMode = computed(() => props.config !== null)
  const canEditPossibleValues = computed(() => !isEditMode.value || (props.canRemovePossibleValues && newConfig.editable))
  const hasStagedPossibleValueRemovals = computed(
    () => isEditMode.value && (props.config?.possibleValues ?? []).some((value) => !newConfig.possibleValues.includes(String(value))),
  )
  const configTypeOptions = [
    { label: 'Unicode', value: 'UnicodeConfig' },
    { label: 'Bool', value: 'BoolConfig' },
  ]
  const newConfig = reactive({
    configId: '',
    description: '',
    type: 'UnicodeConfig' as 'UnicodeConfig' | 'BoolConfig',
    multiValue: false,
    editable: true,
    possibleValues: [] as string[],
    defaultValues: [] as string[],
    boolDefault: 'false',
  })

  const singleDefaultValue = computed(() => newConfig.defaultValues[0] ?? '')

  function scrollFocusedFieldBelowAlerts(target: HTMLElement) {
    const alerts = configurationAlerts.value
    if (!alerts || alerts.contains(target)) return

    requestAnimationFrame(() => {
      const currentAlerts = configurationAlerts.value
      if (!currentAlerts) return
      let scrollContainer = currentAlerts.parentElement
      while (scrollContainer && !['auto', 'scroll'].includes(getComputedStyle(scrollContainer).overflowY)) {
        scrollContainer = scrollContainer.parentElement
      }
      if (!scrollContainer) return

      const overlap = currentAlerts.getBoundingClientRect().bottom + 8 - target.getBoundingClientRect().top
      if (overlap > 0) scrollContainer.scrollBy({ top: -overlap, behavior: 'auto' })
    })
  }

  function ensureFocusedFieldVisible(event: FocusEvent) {
    // Pointer focus must not scroll between mousedown and mouseup, or the click is lost.
    if (event.target instanceof HTMLElement && event.target.matches(':focus-visible')) scrollFocusedFieldBelowAlerts(event.target)
  }

  watch([configurationModeError, hasStagedPossibleValueRemovals, createConfigError], async () => {
    await nextTick()
    const activeElement = document.activeElement
    if (activeElement instanceof HTMLElement && configurationForm.value?.contains(activeElement)) {
      scrollFocusedFieldBelowAlerts(activeElement)
    }
  })

  function addPossibleValue() {
    if (!canEditPossibleValues.value) return
    const value = newPossibleValue.value
    if (value.trim() && !newConfig.possibleValues.includes(value)) {
      newConfig.possibleValues.push(value)
    }
    newPossibleValue.value = ''
  }

  function removePossibleValueLocally(value: string) {
    newConfig.possibleValues = newConfig.possibleValues.filter((possibleValue) => possibleValue !== value)
    newConfig.defaultValues = newConfig.defaultValues.filter((defaultValue) => defaultValue !== value)
    if (newConfig.defaultValues.length <= 1) configurationModeError.value = null
  }

  function requestPossibleValueRemoval(value: string) {
    if (!canEditPossibleValues.value) return
    removePossibleValueLocally(value)
  }

  function setSingleDefault(value: unknown) {
    if (typeof value !== 'string') return
    newConfig.defaultValues = value ? [value] : []
    configurationModeError.value = null
  }

  function setMultiDefault(value: string, selected: boolean | 'indeterminate') {
    const defaults = new Set(newConfig.defaultValues)
    if (selected === true) defaults.add(value)
    else defaults.delete(value)
    newConfig.defaultValues = [...defaults]
    if (newConfig.defaultValues.length <= 1) configurationModeError.value = null
  }

  function clearMultiDefaults() {
    newConfig.defaultValues = []
    configurationModeError.value = null
  }

  function handleMultiValueChange(value: boolean | 'indeterminate') {
    if (value === 'indeterminate') return
    if (value === newConfig.multiValue) return
    if (!value && newConfig.defaultValues.length > 1) {
      configurationModeError.value = String($t('config.resolveDefaultsBeforeSingleValue'))
      return
    }
    if (isEditMode.value) {
      pendingMultiValue.value = value
      showMultiValueChangeConfirmation.value = true
      return
    }
    newConfig.multiValue = value
    configurationModeError.value = null
  }

  function confirmMultiValueChange() {
    if (pendingMultiValue.value === null) return
    newConfig.multiValue = pendingMultiValue.value
    pendingMultiValue.value = null
    showMultiValueChangeConfirmation.value = false
    configurationModeError.value = null
  }

  function cancelMultiValueChange() {
    pendingMultiValue.value = null
    showMultiValueChangeConfirmation.value = false
  }

  function handleConfigTypeChange(value: unknown) {
    if (value !== 'UnicodeConfig' && value !== 'BoolConfig') return
    if (value === newConfig.type) return
    if (isEditMode.value) {
      pendingConfigType.value = value
      showTypeChangeConfirmation.value = true
      return
    }
    if (value === 'BoolConfig' && newConfig.defaultValues.length > 1) {
      configurationModeError.value = String($t('config.resolveDefaultsBeforeSingleValue'))
      return
    }
    newConfig.type = value
    if (value === 'BoolConfig') newConfig.multiValue = false
    configurationModeError.value = null
  }

  function confirmConfigTypeChange() {
    const type = pendingConfigType.value
    if (!type) return
    newConfig.type = type
    newConfig.multiValue = false
    newConfig.possibleValues = []
    newConfig.defaultValues = []
    newConfig.boolDefault = 'false'
    configurationModeError.value = null
    pendingConfigType.value = null
    showTypeChangeConfirmation.value = false
  }

  function cancelConfigTypeChange() {
    pendingConfigType.value = null
    showTypeChangeConfirmation.value = false
  }

  function initializeState() {
    resetState()
    const config = props.config
    if (!config) return
    newConfig.configId = config.configId
    newConfig.description = config.description || ''
    newConfig.type = config.type
    newConfig.multiValue = config.type === 'UnicodeConfig' && config.multiValue
    newConfig.editable = config.editable
    newConfig.possibleValues = (config.possibleValues || []).map((value) => String(value))
    const defaultValues =
      config.defaultValues ??
      (Array.isArray(config.value)
        ? config.value
        : config.value === undefined || config.value === null || config.value === ''
          ? []
          : [config.value])
    newConfig.defaultValues = defaultValues.map((value) => String(value))
    newConfig.boolDefault = String(defaultValues[0] ?? 'false')
  }

  function resetState() {
    creatingConfig.value = false
    createConfigError.value = null
    configurationModeError.value = null
    pendingConfigType.value = null
    showTypeChangeConfirmation.value = false
    newConfig.configId = ''
    newConfig.description = ''
    newConfig.type = 'UnicodeConfig'
    newConfig.multiValue = false
    newConfig.editable = true
    newConfig.possibleValues = []
    newConfig.defaultValues = []
    newConfig.boolDefault = 'false'
    newPossibleValue.value = ''
  }

  function handleClose() {
    open.value = false
    resetState()
  }

  async function handleSubmitConfig() {
    createConfigError.value = null
    if (!newConfig.configId.trim()) return
    if (newConfig.type === 'UnicodeConfig' && !newConfig.multiValue && newConfig.defaultValues.length > 1) {
      configurationModeError.value = String($t('config.resolveDefaultsBeforeSingleValue'))
      return
    }
    creatingConfig.value = true
    try {
      const payload: Parameters<typeof createConfig>[0] = {
        configId: newConfig.configId.trim(),
        type: newConfig.type,
        editable: newConfig.editable,
        multiValue: newConfig.type === 'UnicodeConfig' && newConfig.multiValue,
        description: newConfig.description,
      }
      if (newConfig.type === 'UnicodeConfig') {
        payload.possibleValues = newConfig.possibleValues
        payload.defaultValues = newConfig.defaultValues
      } else {
        payload.defaultValues = [newConfig.boolDefault]
      }
      const result = isEditMode.value ? await updateConfig(newConfig.configId.trim(), payload) : await createConfig(payload)
      if (result.error) throw result.error
      if (isEditMode.value) emit('updated')
      else emit('created')
      handleClose()
    } catch (error: unknown) {
      createConfigError.value = formatApiErrorMessage(error)
    } finally {
      creatingConfig.value = false
    }
  }

  watch(
    open,
    (isOpen) => {
      if (isOpen) initializeState()
      else resetState()
    },
    { immediate: true },
  )

  defineShortcuts({
    ctrl_enter: {
      usingInput: true,
      handler: (e) => {
        e.preventDefault()
        if (newConfig.configId.trim() === '') return
        handleSubmitConfig()
      },
    },
  })
</script>
