<!--
  This file is part of the OPSI-WebGUI application.
  OPSI-WebGUI is the web-based management interface for OPSI.
  https://opsi.org/en/

  Copyright (c) UIB GmbH info@uib.de 2026
  All rights reserved.
  License: AGPL-3.0

  HostsConfigTabs - Tabbed host configuration editor for client and server panels.
-->
<template>
  <div class="flex flex-col h-full min-h-0 opsi-compact-page opsi-dense-form">
    <CoreAppAlertInline
      v-if="possibleValueRemovalError"
      color="error"
      :title="$t('common.error')"
      :description="possibleValueRemovalError"
      variant="subtle"
      closable
      @close="possibleValueRemovalError = null"
    />
    <CoreAppAlertInline
      v-if="globalConfigError"
      color="error"
      :title="$t('common.error')"
      :description="globalConfigError"
      variant="subtle"
      closable
      @close="globalConfigError = null"
    />
    <CoreAppAlertInline
      v-if="globalConfigSuccess"
      color="success"
      :title="$t('common.success')"
      :description="$t('config.updateSuccess')"
      variant="subtle"
      closable
      @close="globalConfigSuccess = false"
    />
    <div class="shrink-0 sticky top-0 z-10 bg-(--color-surface) mb-1">
      <div class="flex flex-wrap items-center gap-1.5" :class="isServerDefaultMode ? 'justify-end' : 'justify-between'">
        <div v-if="!isServerDefaultMode" class="flex items-center gap-1.5">
          <CoreAppTabsNav v-model="activeTab" :tabs="tabDefs" />
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <CoreAppFilterInput
            v-model="paramSearch"
            v-model:options="paramSearchOptions"
            size="xs"
            show-options
            :pattern-valid="paramMatcher.valid"
            input-class="w-full sm:w-52 md:w-64 lg:w-72"
          />
          <CoreAppUnsavedChangesModal
            v-if="showUnsavedModal"
            :config-ref="unsavedChangesRef"
            size="sm"
            @save-all="saveAll"
            @discard-all="discardAll"
          />
          <CoreAppButton
            :icon="icons.refresh"
            color="primary"
            variant="outline"
            size="sm"
            :loading="loadingParams || loadingAttrs"
            :title="String($t('common.refresh'))"
            @click="refresh"
          />
        </div>
      </div>
    </div>

    <div v-show="activeTab === 'parameters'" :class="['flex flex-col min-h-0 flex-1 overflow-hidden bg-(--color-surface)']">
      <div v-if="loadingParams" class="py-8 flex justify-center">
        <CoreAppLoadingSpinner size="md" />
      </div>
      <CoreAppEmptyState
        v-else-if="categoryAwareTree.length === 0"
        :icon="icons.config"
        :message="hostId || hostType === 'server' ? String($t('common.noData')) : String($t('hosts.select'))"
      />
      <CoreAppCard
        v-else
        :ui="{
          root: 'flex flex-col min-h-0 flex-1',
          body: 'p-0 overflow-y-auto min-h-0 flex-1',
        }"
      >
        <HostsParametersTreeForm
          :tree="categoryAwareTree"
          :changed-params="changedParams"
          :readonly="readonly"
          :current-value="currentValue"
          :set-param="setParam"
          :discard-single-param="discardSingleParam"
          :icons="icons"
          :fmt-val="fmtVal"
          :host-type="hostType"
          :is-depot-value-different-from-default="isDepotValueDifferentFromDefault"
          :auto-open-all="!!paramSearch"
          :allow-possible-value-removal="isServerDefaultMode && !readonly"
          :remove-possible-value="requestPossibleValueRemoval"
          :can-manage-global-configs="isServerDefaultMode && !readonly"
          :edit-configuration="openConfigEditor"
          :delete-configuration="requestConfigDeletion"
        />
      </CoreAppCard>
    </div>

    <div v-show="activeTab === 'attributes'" :class="['flex flex-col min-h-0 flex-1 overflow-hidden bg-(--color-surface)']">
      <div v-if="loadingAttrs" class="py-8 flex justify-center">
        <CoreAppLoadingSpinner size="md" />
      </div>
      <CoreAppEmptyState v-else-if="!hostId" :icon="icons.config" :message="String($t('hosts.select'))" />
      <CoreAppCard
        v-else-if="filteredReadonlyAttrKeys.length || filteredEditableAttrKeys.length"
        :ui="{ root: 'flex flex-col min-h-0 flex-1', body: 'overflow-y-auto min-h-0 flex-1' }"
      >
        <div
          v-if="filteredReadonlyAttrKeys.length"
          :class="['border-b border-(--color-border)', filteredEditableAttrKeys.length ? 'mb-1' : '']"
        >
          <div
            v-for="key in filteredReadonlyAttrKeys"
            :key="key"
            class="form-row flex flex-col md:flex-row items-start md:items-center gap-y-0.5 gap-x-4 hover:bg-(--color-surface-hover) rounded transition-colors"
          >
            <span class="text-sm text-(--color-text) min-w-0 md:w-1/3 break-all">
              <CoreAppTooltip v-if="getAttributeHelp(key)" :text="getAttributeHelp(key)">
                <span class="inline-flex items-center gap-1">
                  {{ getAttributeLabel(key) }}
                  <CoreAppIcon :name="icons.info" class="w-3 h-3 text-(--color-text-muted)" />
                </span>
              </CoreAppTooltip>
              <template v-else>{{ getAttributeLabel(key) }}</template>
            </span>
            <span class="text-sm flex-1 truncate" :title="fmtVal(originalAttributes[key])">
              {{ fmtVal(originalAttributes[key]) }}
            </span>
          </div>
        </div>

        <div v-if="filteredEditableAttrKeys.length">
          <div
            v-for="key in filteredEditableAttrKeys"
            :key="key"
            class="form-row flex flex-col md:flex-row items-start md:items-center gap-y-0.5 gap-x-4 hover:bg-(--color-surface-hover) rounded transition-colors"
            :class="isAttrChanged(key) ? 'bg-(--color-changed-bg)' : ''"
          >
            <span class="text-sm text-(--color-text) min-w-0 md:w-1/3 break-all">
              <CoreAppTooltip v-if="getAttributeHelp(key)" :text="getAttributeHelp(key)">
                <span class="inline-flex items-center gap-1">
                  {{ getAttributeLabel(key) }}
                  <CoreAppIcon :name="icons.info" class="w-3 h-3 text-(--color-text-muted)" />
                </span>
              </CoreAppTooltip>
              <template v-else>{{ getAttributeLabel(key) }}</template>
              <span v-if="isAttrChanged(key)" class="inline-flex items-center text-xs text-(--color-changed-text)">
                <CoreAppIcon :name="icons.pencilSquare" class="w-3 h-3" />
              </span>
            </span>
            <div class="flex-1 flex items-center gap-2 min-w-0">
              <CoreAppCheckbox
                v-if="isBooleanAttribute(key)"
                :id="attributeInputId(key)"
                :model-value="toBooleanAttribute(editableAttributes[key])"
                :disabled="readonly"
                :aria-label="getAttributeLabel(key)"
                @update:model-value="(v: boolean | 'indeterminate') => setBooleanAttribute(key, v === true)"
              />
              <CoreAppPasswordInput
                v-else-if="isPasswordAttribute(key)"
                :id="attributeInputId(key)"
                v-model="(editableAttributes as Record<string, string>)[key]"
                size="xs"
                :disabled="readonly"
                class="flex-1"
                :maxlength="32"
                :aria-label="getAttributeLabel(key)"
              />
              <CoreAppInput
                v-else
                :id="attributeInputId(key)"
                v-model="(editableAttributes as Record<string, string>)[key]"
                size="xs"
                :disabled="readonly"
                class="flex-1"
                :aria-label="getAttributeLabel(key)"
              />
              <CoreAppButton
                v-if="isAttrChanged(key)"
                size="xs"
                variant="ghost"
                color="neutral"
                :icon="icons.x"
                :title="$t('common.discard')"
                @click="discardSingleAttribute(key)"
                intent="destructive"
              />
            </div>
          </div>
        </div>
      </CoreAppCard>
    </div>
  </div>
  <CoreAppModal v-model:open="showPossibleValueRemovalConfirmation" :title="$t('config.removePossibleValueTitle')">
    <template #body>
      <CoreAppAlertInline v-if="possibleValueRemovalError" color="error" :description="possibleValueRemovalError" variant="subtle" />
      <p v-else-if="pendingPossibleValueRemoval" class="m-0">
        {{
          $t('config.removePossibleValueConfirm', {
            configId: pendingPossibleValueRemoval.configId,
            value: formatConfigValuePreview(pendingPossibleValueRemoval.value),
          })
        }}
      </p>
    </template>
    <template #footer>
      <div class="flex justify-end gap-2">
        <CoreAppButton intent="dismiss" :disabled="removingPossibleValue" @click="showPossibleValueRemovalConfirmation = false">
          {{ $t('common.cancel') }}
        </CoreAppButton>
        <CoreAppButton
          color="error"
          variant="solid"
          :loading="removingPossibleValue"
          :disabled="!pendingPossibleValueRemoval || removingPossibleValue"
          @click="confirmPossibleValueRemoval"
        >
          {{ $t('common.remove') }}
        </CoreAppButton>
      </div>
    </template>
  </CoreAppModal>
  <HostsCreateConfigModal
    v-model:open="showConfigEditor"
    :config="configBeingEdited"
    :can-remove-possible-values="isServerDefaultMode && !readonly"
    @updated="handleConfigUpdated"
  />
  <CoreAppModal
    v-model:open="showConfigDeletionConfirmation"
    :title="$t('config.deleteConfiguration', { configId: configBeingDeleted?.configId ?? '' })"
  >
    <template #body>
      <CoreAppAlertInline v-if="configDeletionError" color="error" :description="configDeletionError" variant="subtle" />
      <p v-else-if="configBeingDeleted" class="m-0">
        {{ $t('config.deleteConfigurationConfirm', { configId: configBeingDeleted.configId }) }}
      </p>
    </template>
    <template #footer>
      <div class="flex justify-end gap-2">
        <CoreAppButton intent="dismiss" :disabled="deletingConfig" @click="showConfigDeletionConfirmation = false">
          {{ $t('common.cancel') }}
        </CoreAppButton>
        <CoreAppButton
          color="error"
          variant="solid"
          :loading="deletingConfig"
          :disabled="!configBeingDeleted || deletingConfig"
          @click="confirmConfigDeletion"
        >
          {{ $t('common.delete') }}
        </CoreAppButton>
      </div>
    </template>
  </CoreAppModal>
</template>

<script setup lang="ts">
  import { formatApiErrorMessage } from '~/composables/useApiHelpers'
  import { createTextFilterOptions, createTextMatcher, type TextFilterOptions } from '~/composables/useTextFilter'
  import { formatConfigValuePreview } from '~/utils/configValuePreview'

  interface Param {
    configId: string
    type: 'BoolConfig' | 'UnicodeConfig'
    description?: string
    defaultValues?: unknown[]
    possibleValues: unknown[]
    multiValue: boolean
    editable: boolean
    differentFromDefault?: boolean
    differentFromDepot?: boolean
    objects?: Record<string, unknown>
    value?: unknown
    newValue?: string
    newValues?: unknown[]
  }

  interface Props {
    hostId?: string | null
    hostType?: 'client' | 'server'
    readonly?: boolean
    tab?: string
    search?: string
  }

  const props = withDefaults(defineProps<Props>(), {
    hostId: null,
    hostType: 'client',
    readonly: false,
    tab: '',
    search: undefined,
  })

  const emit = defineEmits<{
    saved: []
    'update:search': [value: string]
    'update:tab': [value: string]
  }>()

  const icons = useIcons()
  const { t: $t } = useI18n()
  const {
    getHostConfigObjects,
    saveHostConfigState,
    saveServerConfigValues,
    getHostAttributes,
    getServerAttributes,
    updateClientAttributes,
    updateServerAttributes,
    getServerDefaultConfig,
    removeServerConfigValue,
    deleteConfig,
  } = useApiHelpers()

  const isServerDefaultMode = computed(() => props.hostType === 'server' && !props.hostId)
  const showPossibleValueRemovalConfirmation = ref(false)
  const pendingPossibleValueRemoval = ref<{ configId: string; value: string } | null>(null)
  const removingPossibleValue = ref(false)
  const possibleValueRemovalError = ref<string | null>(null)
  const globalConfigError = ref<string | null>(null)
  const globalConfigSuccess = ref(false)
  const configBeingEdited = ref<Param | null>(null)
  const showConfigEditor = ref(false)
  const configBeingDeleted = ref<Param | null>(null)
  const showConfigDeletionConfirmation = ref(false)
  const deletingConfig = ref(false)
  const configDeletionError = ref<string | null>(null)

  function requestPossibleValueRemoval(configId: string, value: string) {
    const config = flatParams.value.find((param) => param.configId === configId)
    if (!isServerDefaultMode.value || props.readonly || !config?.editable) return
    pendingPossibleValueRemoval.value = { configId, value }
    possibleValueRemovalError.value = null
    showPossibleValueRemovalConfirmation.value = true
  }

  async function confirmPossibleValueRemoval() {
    const pending = pendingPossibleValueRemoval.value
    const config = pending ? flatParams.value.find((param) => param.configId === pending.configId) : null
    if (!pending || !config?.editable || removingPossibleValue.value || !isServerDefaultMode.value || props.readonly) return

    removingPossibleValue.value = true
    possibleValueRemovalError.value = null
    try {
      const { error } = await removeServerConfigValue(pending.configId, pending.value)
      if (error) {
        possibleValueRemovalError.value = formatApiErrorMessage(error)
        return
      }

      discardSingleParam(pending.configId)
      pendingPossibleValueRemoval.value = null
      showPossibleValueRemovalConfirmation.value = false
      const refreshError = await fetchParameters()
      if (refreshError) possibleValueRemovalError.value = formatApiErrorMessage(refreshError)
    } catch (error) {
      possibleValueRemovalError.value = formatApiErrorMessage(error)
    } finally {
      removingPossibleValue.value = false
    }
  }

  function openConfigEditor(config: Param) {
    if (!isServerDefaultMode.value || props.readonly) return
    globalConfigError.value = null
    globalConfigSuccess.value = false
    configBeingEdited.value = config
    showConfigEditor.value = true
  }

  async function handleConfigUpdated() {
    const configId = configBeingEdited.value?.configId
    showConfigEditor.value = false
    configBeingEdited.value = null
    if (configId) discardSingleParam(configId)
    const error = await fetchParameters()
    if (error) {
      globalConfigError.value = formatApiErrorMessage(error)
    } else {
      globalConfigSuccess.value = true
    }
  }

  function requestConfigDeletion(config: Param) {
    if (!isServerDefaultMode.value || props.readonly) return
    configBeingDeleted.value = config
    configDeletionError.value = null
    showConfigDeletionConfirmation.value = true
  }

  async function confirmConfigDeletion() {
    const config = configBeingDeleted.value
    if (!config || !isServerDefaultMode.value || props.readonly || deletingConfig.value) return

    deletingConfig.value = true
    configDeletionError.value = null
    try {
      const { error } = await deleteConfig(config.configId)
      if (error) {
        configDeletionError.value = formatApiErrorMessage(error)
        return
      }

      discardSingleParam(config.configId)
      configBeingDeleted.value = null
      showConfigDeletionConfirmation.value = false
      const refreshError = await fetchParameters()
      if (refreshError) globalConfigError.value = formatApiErrorMessage(refreshError)
    } catch (error) {
      configDeletionError.value = formatApiErrorMessage(error)
    } finally {
      deletingConfig.value = false
    }
  }
  const activeTab = ref(isServerDefaultMode.value ? 'parameters' : props.tab || 'attributes')
  watch(
    () => [props.tab, isServerDefaultMode.value] as const,
    ([tab, defaultMode]) => {
      if (defaultMode) activeTab.value = 'parameters'
      else if (tab) activeTab.value = tab
    },
  )
  watch(activeTab, (v) => emit('update:tab', v))

  const showUnsavedModal = computed(() => hasAnyChanges.value || changedParams.value.size > 0 || hasAttributeChanges.value)

  const unsavedChangesRef = computed(() => ({
    hasAnyChanges: hasAnyChanges.value,
    isSaving: isSaving.value,
    changedCount: changedCount.value,
    changedParams: changedParams.value,
    changedAttributesList: changedAttributesList.value,
    saveAll,
    discardAll,
    discardSingleParam,
    discardSingleAttribute,
    getOriginalParamValue,
    fmtVal,
  }))

  const tabDefs = computed(() => [
    ...(!isServerDefaultMode.value ? [{ label: String($t('common.attributes')), value: 'attributes' }] : []),
    {
      label: !props.hostId && props.hostType === 'server' ? String($t('config.paramsDefault')) : String($t('config.params')),
      value: 'parameters',
    },
  ])
  const loadingParams = ref(false)
  const savingParams = ref(false)
  const rawParams = shallowRef<Record<string, Param[]>>({})
  const changedParams = ref(new Map<string, unknown>())
  const _internalSearch = ref('')
  const paramSearch = computed({
    get: () => (props.search !== undefined ? props.search : _internalSearch.value),
    set: (v: string) => {
      if (props.search !== undefined) emit('update:search', v)
      else _internalSearch.value = v
    },
  })
  const activeCategory = ref('all')
  const paramsFetchRequestId = ref(0)
  const paramSearchOptions = ref<TextFilterOptions>(createTextFilterOptions())
  const paramMatcher = computed(() => createTextMatcher(paramSearch.value, paramSearchOptions.value))

  const flatParams = computed<Param[]>(() => {
    const all: Param[] = []
    for (const items of Object.values(rawParams.value)) {
      for (const p of items) {
        if (p.configId) {
          all.push(p)
        }
      }
    }
    return all.sort((a, b) => a.configId.localeCompare(b.configId))
  })

  interface TreeNode {
    key: string
    label: string
    params?: Param[]
    children?: TreeNode[]
    leafCount?: number
  }

  const categoryAwareTree = computed<TreeNode[]>(() => {
    const matches = paramMatcher.value.test
    const raw = rawParams.value
    const categoryOrder = ['general', 'clientconfig', 'opsi-script', 'opsiclientd', 'software-on-demand', 'licensing']
    const categoryKeys = [
      ...categoryOrder.filter((k) => k in raw),
      ...Object.keys(raw)
        .filter((k) => !categoryOrder.includes(k))
        .sort(),
    ]

    function buildSubTree(params: Param[], category: string): TreeNode[] {
      interface ParamNode {
        params: Param[]
        children: Map<string, ParamNode>
      }
      type ParamBranch = Map<string, ParamNode>
      const root: ParamBranch = new Map()
      const categoryPrefix = category + '.'
      for (const p of params) {
        if (matches && !matches(p.configId) && !matches(p.description || '')) continue
        const configId = p.configId.startsWith(categoryPrefix) ? p.configId.slice(categoryPrefix.length) : p.configId
        const parts = configId.split('.')
        let node = root
        let current: ParamNode | undefined
        for (const part of parts) {
          current = node.get(part)
          if (!current) {
            current = { params: [], children: new Map() }
            node.set(part, current)
          }
          node = current.children
        }
        current?.params.push(p)
      }
      function toTree(obj: ParamBranch, pre: string): TreeNode[] {
        return [...obj.entries()]
          .sort(([, a], [, b]) => {
            const aHasChildren = a.children.size > 0
            const bHasChildren = b.children.size > 0
            if (aHasChildren && !bHasChildren) return -1
            if (!aHasChildren && bHasChildren) return 1
            return 0
          })
          .map(([key, value]) => {
            const children = toTree(value.children, pre + key + '.')
            const leafCount = value.params.length + children.reduce((sum, c) => sum + (c.leafCount ?? 0), 0)
            return {
              key: pre + key,
              label: key,
              ...(value.params.length > 0 ? { params: value.params } : {}),
              ...(children.length > 0 ? { children } : {}),
              leafCount,
            }
          })
      }
      return toTree(root, categoryPrefix)
    }

    return categoryKeys
      .map((cat) => {
        const children = buildSubTree(raw[cat] || [], cat)
        const leafCount = children.reduce((sum, c) => sum + (c.leafCount ?? 0), 0)
        return { key: cat, label: cat, children, leafCount }
      })
      .filter((n) => n.children.length > 0)
  })

  function getOriginalValue(p: Param): unknown {
    let raw: unknown
    if (props.hostId && p.objects && props.hostId in p.objects) {
      raw = p.objects[props.hostId]
    } else if (!props.hostId && p.value !== undefined) {
      raw = p.value
    } else if (p.defaultValues !== undefined) {
      raw = p.defaultValues
    } else {
      raw = p.type === 'BoolConfig' ? false : ''
    }
    if (p.type === 'BoolConfig') {
      if (typeof raw === 'boolean') return raw
      if (Array.isArray(raw)) return raw.length > 0 ? Boolean(raw[0]) : false
      return Boolean(raw)
    }
    if (p.multiValue) {
      if (Array.isArray(raw)) return raw.map(String)
      if (raw === '' || raw === null || raw === undefined) return []
      return [String(raw)]
    }
    if (Array.isArray(raw)) return raw.length > 0 ? String(raw[0]) : ''
    if (raw === null || raw === undefined) return ''
    return String(raw)
  }

  function isDepotValueDifferentFromDefault(p: Param): boolean {
    return Boolean(p.differentFromDefault)
  }

  function currentValue(p: Param): unknown {
    if (changedParams.value.has(p.configId)) return changedParams.value.get(p.configId)
    return getOriginalValue(p)
  }

  function fmtVal(v: unknown): string {
    if (v === null || v === undefined) return '-'
    if (Array.isArray(v)) return v.join(', ')
    return String(v)
  }

  function attributeInputId(key: string): string {
    return `host-attr-${key.replace(/[^a-zA-Z0-9_-]/g, '-')}`
  }

  function setParam(p: Param, value: unknown) {
    if (props.readonly) return
    const orig = getOriginalValue(p)
    if (JSON.stringify(orig) === JSON.stringify(value)) changedParams.value.delete(p.configId)
    else changedParams.value.set(p.configId, value)
  }

  function getOriginalParamValue(configId: string): unknown {
    const p = flatParams.value.find((fp) => fp.configId === configId)
    if (!p) return undefined
    return getOriginalValue(p)
  }

  function discardSingleParam(configId: string) {
    const next = new Map(changedParams.value)
    next.delete(configId)
    changedParams.value = next
  }

  const loadingAttrs = ref(false)
  const savingAttrs = ref(false)
  const attributesLoadedHostId = ref<string | null>(null)
  const originalAttributes = ref<Record<string, unknown>>({})
  const editableAttributes = ref<Record<string, unknown>>({})

  const hasAttributeChanges = computed(() =>
    Object.keys(editableAttributes.value).some(
      (k) => !isReadonlyAttribute(k) && JSON.stringify(originalAttributes.value[k]) !== JSON.stringify(editableAttributes.value[k]),
    ),
  )
  const changedAttributesList = computed(() =>
    Object.keys(editableAttributes.value)
      .filter((k) => !isReadonlyAttribute(k) && JSON.stringify(originalAttributes.value[k]) !== JSON.stringify(editableAttributes.value[k]))
      .map((k) => ({
        key: k,
        label: getAttributeLabel(k),
        oldValue: originalAttributes.value[k],
        newValue: editableAttributes.value[k],
      })),
  )

  function discardSingleAttribute(key: string) {
    const value = originalAttributes.value[key]
    if (key === 'smartCache' || key === 'wanMode') setBooleanAttribute(key, toBooleanAttribute(value))
    else editableAttributes.value = { ...editableAttributes.value, [key]: value }
  }

  function setBooleanAttribute(key: string, value: boolean) {
    editableAttributes.value[key] = value
    if (value && key === 'smartCache' && 'wanMode' in editableAttributes.value) editableAttributes.value.wanMode = false
    if (value && key === 'wanMode' && 'smartCache' in editableAttributes.value) editableAttributes.value.smartCache = false
  }

  const READONLY_KEYS = ['type', 'created', 'lastSeen', 'systemUUID', 'hostId', 'depotId', 'id', 'uefi', 'uefi_value']
  const PASSWORD_KEYS = ['opsiHostKey', 'oneTimePassword']
  const BOOLEAN_ATTRIBUTE_KEYS = ['isMasterDepot', 'smartCache', 'installOnShutdown', 'monitoring', 'wanMode']
  const ATTR_LABELS: Record<string, string> = {
    hostId: 'Host ID',
    depotId: 'Depot ID',
    description: 'Description',
    notes: 'Notes',
    hardwareAddress: 'MAC Address',
    ipAddress: 'IP Address',
    inventoryNumber: 'Inventory #',
    created: 'Created',
    lastSeen: 'Last Seen',
    systemUUID: 'System UUID',
    opsiHostKey: 'OPSI Host Key',
    oneTimePassword: 'One-Time Password',
    uefi: 'UEFI',
    uefi_value: 'UEFI boot value',
    installOnShutdown: 'Install pending software on shutdown',
    monitoring: 'Monitoring',
    type: 'Type',
    isMasterDepot: 'Is Master Depot',
    masterDepotId: 'Master Depot ID',
    networkAddress: 'Network Address',
    depotRemoteUrl: 'Depot URL',
  }

  const ATTRIBUTE_HELP: Record<string, string> = {
    monitoring: String($t('config.attributeHelp.monitoring')),
  }

  const isReadonlyAttribute = (k: string) => READONLY_KEYS.includes(k)
  const isPasswordAttribute = (k: string) => PASSWORD_KEYS.includes(k)
  const isBooleanAttribute = (k: string) => typeof originalAttributes.value[k] === 'boolean' || BOOLEAN_ATTRIBUTE_KEYS.includes(k)
  const toBooleanAttribute = (value: unknown) => value === true || value === 1 || value === '1' || value === 'true'
  const getAttributeLabel = (k: string) => {
    if (k === 'smartCache' || k === 'wanMode') return String($t(`config.attributes.${k}`))
    return ATTR_LABELS[k] || k.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase())
  }
  const getAttributeHelp = (k: string) => ATTRIBUTE_HELP[k]

  const readonlyAttrKeys = computed(() => Object.keys(editableAttributes.value).filter((k) => isReadonlyAttribute(k)))
  const editableAttrKeys = computed(() => {
    const keys = Object.keys(editableAttributes.value).filter((k) => !isReadonlyAttribute(k))
    const smartCacheIndex = keys.indexOf('smartCache')
    const wanModeIndex = keys.indexOf('wanMode')
    if (smartCacheIndex !== -1 && wanModeIndex !== -1) {
      const firstIndex = Math.min(smartCacheIndex, wanModeIndex)
      const otherKeys = keys.filter((key) => key !== 'smartCache' && key !== 'wanMode')
      otherKeys.splice(firstIndex, 0, 'smartCache', 'wanMode')
      return otherKeys
    }
    return keys
  })
  const filteredReadonlyAttrKeys = computed(() => {
    const matches = paramMatcher.value.test
    if (!matches) return readonlyAttrKeys.value
    return readonlyAttrKeys.value.filter((k) => matches(getAttributeLabel(k)) || matches(String(originalAttributes.value[k] ?? '')))
  })

  const filteredEditableAttrKeys = computed(() => {
    const matches = paramMatcher.value.test
    if (!matches) return editableAttrKeys.value
    return editableAttrKeys.value.filter((k) => matches(getAttributeLabel(k)) || matches(String(editableAttributes.value[k] ?? '')))
  })

  async function fetchParameters(): Promise<Error | null> {
    const requestId = ++paramsFetchRequestId.value
    loadingParams.value = true
    try {
      if (props.hostId) {
        const { data, error } = await getHostConfigObjects(props.hostId)
        if (requestId !== paramsFetchRequestId.value) return null
        if (error) throw error
        rawParams.value = (data as Record<string, Param[]>) || {}
      } else if (props.hostType === 'server') {
        // Server defaults are fetched once in full; filtering happens client-side
        // in categoryAwareTree (refetching per keystroke made search feel slow).
        const { data, error } = await getServerDefaultConfig()
        if (requestId !== paramsFetchRequestId.value) return null
        if (error) throw error
        rawParams.value = (data as Record<string, Param[]>) || {}
      } else {
        if (requestId !== paramsFetchRequestId.value) return null
        rawParams.value = {}
      }
    } catch (error) {
      if (requestId !== paramsFetchRequestId.value) return null
      rawParams.value = {}
      return error instanceof Error ? error : new Error(String(error))
    } finally {
      if (requestId === paramsFetchRequestId.value) {
        loadingParams.value = false
      }
    }
    return null
  }

  async function fetchAttributes() {
    if (!props.hostId) {
      attributesLoadedHostId.value = null
      originalAttributes.value = {}
      editableAttributes.value = {}
      return
    }
    loadingAttrs.value = true
    try {
      const fetcher = props.hostType === 'server' ? getServerAttributes(props.hostId) : getHostAttributes(props.hostId)
      const { data } = await fetcher
      const attrs = (data as Array<Record<string, unknown>>)?.[0] || {}
      for (const key of ['smartCache', 'wanMode']) {
        if (key in attrs) attrs[key] = toBooleanAttribute(attrs[key])
      }
      originalAttributes.value = { ...attrs }
      editableAttributes.value = { ...attrs }
      attributesLoadedHostId.value = props.hostId
    } catch {
      attributesLoadedHostId.value = null
      originalAttributes.value = {}
      editableAttributes.value = {}
    } finally {
      loadingAttrs.value = false
    }
  }

  watch(
    () => props.hostId,
    async (newId) => {
      changedParams.value.clear()
      _internalSearch.value = ''
      if (props.search !== undefined) emit('update:search', '')
      activeCategory.value = 'all'
      await fetchParameters()
      if (newId && activeTab.value === 'attributes') {
        await fetchAttributes()
      } else {
        attributesLoadedHostId.value = null
        originalAttributes.value = {}
        editableAttributes.value = {}
      }
    },
    { immediate: true },
  )

  watch(activeTab, async (tab) => {
    if (tab !== 'attributes' || !props.hostId) return
    if (attributesLoadedHostId.value === props.hostId) return
    await fetchAttributes()
  })

  watch(
    () => props.hostType,
    async (type) => {
      if (type === 'server' && !props.hostId) await fetchParameters()
    },
    { immediate: false },
  )

  async function saveParameters() {
    if (props.readonly) return
    savingParams.value = true
    try {
      const changes = Array.from(changedParams.value.entries()).map(([configId, value]) => ({
        configId,
        value,
      }))
      if (props.hostId) await saveHostConfigState(props.hostId, changes)
      else await saveServerConfigValues(changes)
      changedParams.value.clear()
      await fetchParameters()
      emit('saved')
    } finally {
      savingParams.value = false
    }
  }

  function discardParams() {
    changedParams.value.clear()
  }

  async function saveAttributes() {
    if (props.readonly || !props.hostId) return
    savingAttrs.value = true
    try {
      // Only send changed attributes to avoid re-hashing already-stored password fields
      const changedAttrs: Record<string, unknown> = { hostId: props.hostId }
      for (const key of Object.keys(editableAttributes.value)) {
        if (!isReadonlyAttribute(key) && JSON.stringify(originalAttributes.value[key]) !== JSON.stringify(editableAttributes.value[key])) {
          changedAttrs[key] = editableAttributes.value[key]
        }
      }
      if (Object.keys(changedAttrs).length === 0) return
      if (props.hostType === 'server') await updateServerAttributes(props.hostId, changedAttrs)
      else await updateClientAttributes(props.hostId, changedAttrs)
      originalAttributes.value = { ...editableAttributes.value }
      emit('saved')
    } finally {
      savingAttrs.value = false
    }
  }

  function discardAttributeChanges() {
    editableAttributes.value = { ...originalAttributes.value }
  }

  const hasParamChanges = computed(() => changedParams.value.size > 0)
  const hasAnyChanges = computed(() => hasParamChanges.value || hasAttributeChanges.value)
  const changedCount = computed(() => changedParams.value.size + changedAttributesList.value.length)
  const isSaving = computed(() => savingParams.value || savingAttrs.value)

  function isAttrChanged(key: string): boolean {
    return !isReadonlyAttribute(key) && JSON.stringify(originalAttributes.value[key]) !== JSON.stringify(editableAttributes.value[key])
  }

  async function saveAll() {
    if (hasParamChanges.value) await saveParameters()
    if (hasAttributeChanges.value) await saveAttributes()
  }

  function discardAll() {
    discardParams()
    discardAttributeChanges()
  }

  async function refresh() {
    changedParams.value.clear()
    await fetchParameters()
    if (props.hostId && activeTab.value === 'attributes') await fetchAttributes()
  }

  defineExpose({
    refresh,
    hasAnyChanges,
    saveAll,
    discardAll,
  })
</script>
