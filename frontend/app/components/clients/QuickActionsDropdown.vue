<!--
  This file is part of the OPSI-WebGUI application.
  OPSI-WebGUI is the web-based management interface for OPSI.
  https://opsi.org/en/

  Copyright (c) UIB GmbH info@uib.de 2026
  All rights reserved.
  License: AGPL-3.0

  ClientsQuickActionsDropdown - Bulk action dropdown for selected clients (on-demand, reboot, etc).
-->
<template>
  <div ref="actionMenuContainer" v-bind="attrs" class="relative">
    <!-- Inline mode: just a dropdown trigger icon (for row actions) -->
    <template v-if="inline">
      <CoreAppSelectMenu
        v-if="clientIds.length > 0"
        borderless
        no-caret
        size="xs"
        :items="actionItems"
        :model-value="null"
        :open="actionMenuOpen"
        :disabled="loading"
        :aria-label="String($t('clients.actions'))"
        :ui="{ content: 'max-h-96 overflow-y-auto' }"
        data-testid="client-quick-actions-trigger-inline"
        @update:open="actionMenuOpen = $event"
        @update:model-value="handleActionSelect"
      >
        <CoreAppLoadingSpinner v-if="loading" size="xs" />
        <CoreAppIcon v-else :name="icons.moreVertical" class="w-4 h-4" />
        <template #item-leading="{ item }">
          <CoreAppImage
            v-if="menuItem(item).image"
            :src="menuItem(item).image as string"
            :dark-src="menuItem(item).darkImage"
            :alt="menuItem(item).label"
            image-class="w-5 h-5 shrink-0"
          />
          <CoreAppIcon v-else :name="menuItem(item).icon" class="w-5 h-5 shrink-0" />
        </template>
      </CoreAppSelectMenu>
    </template>
    <!-- Standard mode: button with badge -->
    <template v-else>
      <CoreAppSelectMenu
        v-if="clientIds.length > 0"
        command
        borderless
        no-caret
        size="sm"
        :items="actionItems"
        :model-value="null"
        :open="actionMenuOpen"
        :class="compact ? '' : 'w-full'"
        :aria-label="`${clientIds.length} ${$t('clients.actions')}`"
        :ui="{ content: 'max-h-96 overflow-y-auto' }"
        data-testid="client-quick-actions-trigger"
        @update:open="actionMenuOpen = $event"
        @update:model-value="handleActionSelect"
      >
        <CoreAppIcon :name="icons.client" class="w-4 h-4" />
        <CoreAppBadge size="xs" color="primary">{{ clientIds.length }}</CoreAppBadge>
        <span v-if="!compact">{{ $t('clients.actions') }}</span>
        <template #item-leading="{ item }">
          <CoreAppImage
            v-if="menuItem(item).image"
            :src="menuItem(item).image as string"
            :dark-src="menuItem(item).darkImage"
            :alt="menuItem(item).label"
            image-class="w-5 h-5 shrink-0"
          />
          <CoreAppIcon v-else :name="menuItem(item).icon" class="w-5 h-5 shrink-0" />
        </template>
      </CoreAppSelectMenu>
      <CoreAppTooltip v-else :text="String($t('clients.selectFirst'))">
        <CoreAppButton
          intent="command"
          variant="soft"
          color="primary"
          size="sm"
          :class="compact ? '' : 'w-full'"
          :disabled="true"
          :aria-label="String($t('clients.selectFirst'))"
        >
          <CoreAppIcon :name="icons.client" class="w-4 h-4" />
          <span v-if="!compact">{{ $t('clients.actions') }}</span>
          <CoreAppIcon v-if="!compact" :name="icons.chevronDown" class="w-3 h-3 ml-1" />
        </CoreAppButton>
      </CoreAppTooltip>
    </template>
  </div>

  <CoreAppModal v-if="confirmMounted" v-model:open="confirmOpen" :dismissible="true" data-testid="client-quick-actions-dialog">
    <template #content>
      <div class="p-3 min-w-87.5" @click.stop>
        <div class="flex items-center justify-between mb-2">
          <h3 class="text-sm font-heading !font-bold tracking-wide flex items-center gap-2 m-0">
            <CoreAppImage
              v-if="currentAction === 'deployClientAgent'"
              src="opsi-client-agent.svg"
              dark-src="opsi-client-agent-light.svg"
              :alt="actionLabel(currentAction)"
              image-class="w-8 h-8 shrink-0"
            />
            <CoreAppIcon v-else :name="currentActionIcon" class="w-8 h-8 text-(--color-text-muted)" />
            {{ actionLabel(currentAction) }}
            <span v-if="clientIds.length === 1" class="text-(--color-text-muted) font-normal normal-case truncate max-w-48">{{
              clientIds[0]
            }}</span>
            <span v-else-if="clientIds.length > 1" class="text-(--color-text-muted) font-normal"
              >({{ clientIds.length }} {{ $t('clients.title') }})</span
            >
          </h3>
          <CoreAppButton
            :icon="closeIcon"
            variant="ghost"
            color="neutral"
            :aria-label="String($t('common.close'))"
            @click="confirmOpen = false"
          />
        </div>

        <CoreAppAlertInline
          v-if="statusMessage && statusMessage.type === 'error'"
          color="error"
          :title="$t('common.error')"
          :description="statusMessage.message"
          variant="subtle"
          class="mb-3"
          closable
          @close="statusMessage = null"
        />

        <div v-if="currentAction === 'onDemand'" class="mb-3 p-2">
          <p class="text-sm font-semibold text-(--color-text) mb-2">
            {{ $t('actions.fireEventDesc', { event: 'on_demand' }) }}
          </p>
        </div>

        <div v-if="currentAction === 'timer'" class="mb-3 p-2">
          <p class="text-sm font-semibold text-(--color-text) mb-1">
            {{ $t('actions.fireEventDesc', { event: 'timer' }) }}
          </p>
          <p class="text-sm text-(--color-text-muted)">{{ $t('actions.timerEventScopeHelp') }}</p>
        </div>

        <div v-if="currentAction === 'notify'" class="mb-4">
          <CoreAppFormField :label="$t('notifications.text')" required>
            <CoreAppTextarea v-model="notifyText" :rows="3" class="w-full" required />
          </CoreAppFormField>
        </div>

        <div v-if="currentAction === 'reboot'" class="mb-3 p-2 bg-(--color-warning-soft-bg) rounded border border-(--color-warning)/30">
          <div class="flex items-start gap-2">
            <CoreAppIcon :name="icons.warning" class="w-4 h-4 text-(--color-warning-soft-text) mt-0.5" />
            <p class="text-sm font-semibold text-(--color-warning-soft-text)">
              {{ $t('clients.reboot.warn') }}
            </p>
          </div>
        </div>

        <div v-if="currentAction === 'shutdown'" class="mb-3 p-2 bg-(--color-warning-soft-bg) rounded border border-(--color-warning)/30">
          <div class="flex items-start gap-2">
            <CoreAppIcon :name="icons.warning" class="w-4 h-4 text-(--color-warning-soft-text) mt-0.5" />
            <p class="text-sm font-semibold text-(--color-warning-soft-text)">
              {{ $t('clients.shutdown.warn') }}
            </p>
          </div>
        </div>

        <div v-if="currentAction === 'deployClientAgent'" class="space-y-4 mb-4">
          <div class="flex items-center gap-3 mb-1">
            <p class="text-sm font-semibold text-(--color-text) m-0">{{ $t('clients.deployDesc') }}</p>
          </div>
          <div class="grid grid-cols-3 gap-2 mb-3">
            <CoreAppButton
              v-for="os in osTypes"
              :key="os.value"
              :variant="deployOptions.type === os.value ? 'solid' : 'outline'"
              :aria-pressed="deployOptions.type === os.value"
              :color="deployOptions.type === os.value ? 'primary' : 'neutral'"
              size="sm"
              class="justify-center"
              @click="deployOptions.type = os.value"
            >
              <CoreAppIcon :name="os.icon" class="w-6 h-6 mr-1" />
              {{ os.label }}
            </CoreAppButton>
          </div>
          <div class="text-sm text-(--color-text-muted) mb-3">
            {{ $t('clients.deployRequirements') }}
            <NuxtLink
              :to="`https://docs.opsi.org/opsi-docs-${locale === 'de' ? 'de' : 'en'}/4.3/clients/${deployOptions.type}-client/adding-clients.html#firststeps-software-deployment-client-integration-opsi-deploy`"
              target="_blank"
              class="text-(--color-text-muted) hover:text-opsi-blue"
            >
              {{
                $t('clients.deployRequirementsLinkText', { platform: osTypes.find((osType) => osType.value === deployOptions.type)?.label })
              }}
            </NuxtLink>
          </div>
          <CoreAppFormField :label="$t('auth.username')" required>
            <CoreAppInput v-model="deployOptions.username" size="sm" class="w-full" required />
          </CoreAppFormField>
          <CoreAppFormField :label="$t('auth.password')" required>
            <CoreAppInput
              v-model="deployOptions.password"
              type="password"
              size="sm"
              class="w-full"
              required
              @keydown.enter.prevent="executeAction"
            />
          </CoreAppFormField>
        </div>

        <div v-if="currentAction === 'rename'" class="space-y-4 mb-4">
          <p class="text-sm font-semibold text-(--color-text) mb-1">
            {{ $t('clients.rename.desc') }}
          </p>
          <div class="space-y-3">
            <CoreAppFormField :label="$t('fields.hostnameWithoutDomain')" :error="renameValidation.message || undefined" required>
              <CoreAppInput v-model="renameHostname" required :color="renameValidation.color as any" />
            </CoreAppFormField>
            <CoreAppFormField :label="$t('fields.domain')" :error="renameValidation.domainMessage || undefined" required>
              <CoreAppInput v-model="renameDomain" required />
            </CoreAppFormField>
          </div>
        </div>

        <div v-if="currentAction === 'delete'" class="mb-3 p-2 bg-(--color-error-soft-bg) rounded border border-(--color-error)/30">
          <div class="flex items-start gap-2">
            <CoreAppIcon :name="icons.warning" class="w-4 h-4 text-(--color-error-soft-text) mt-0.5" />
            <div>
              <p class="text-sm font-semibold text-(--color-error-soft-text)">
                {{ $t('clients.delete.warn') }}
              </p>
              <p class="text-sm text-(--color-error-soft-text) mt-1">
                {{ $t('clients.delete.desc') }}
              </p>
            </div>
          </div>
        </div>

        <div class="flex justify-end gap-2 pt-3 border-(--color-border)">
          <CoreAppButton intent="dismiss" @click="confirmOpen = false">{{ $t('common.cancel') }} </CoreAppButton>
          <CoreAppButton
            :color="currentAction === 'delete' ? 'error' : 'primary'"
            :loading="loading"
            :disabled="isReadOnly || !canExecute"
            @click="executeAction"
          >
            {{ actionLabel(currentAction) }}
          </CoreAppButton>
        </div>
      </div>
    </template>
  </CoreAppModal>

  <CoreAppModal v-if="resultMounted" v-model:open="resultOpen" :dismissible="true" :ui="{ content: 'w-[94vw] max-w-4xl max-h-[84vh]' }">
    <template #content>
      <div class="p-4">
        <div class="flex items-center justify-between mb-3">
          <h3 class="text-sm font-heading !font-bold tracking-wide flex items-center gap-2 m-0">
            <CoreAppIcon :name="currentActionIcon" class="w-5 h-5 text-(--color-text-muted)" />
            {{ $t('common.results') }} - {{ actionLabel(currentAction) }}
          </h3>
          <CoreAppButton
            :icon="closeIcon"
            variant="ghost"
            color="neutral"
            :aria-label="String($t('common.close'))"
            @click="resultOpen = false"
          />
        </div>

        <CoreAppActionResultsTable v-model:filter="resultFilter" :details="actionResultDetails" />
      </div>
    </template>
  </CoreAppModal>
</template>

<script setup lang="ts">
  import { formatApiErrorMessage, normalizeActionResults } from '~/composables/useApiHelpers'
  defineOptions({ inheritAttrs: false })

  const attrs = useAttrs()
  import { useSelectionStore } from '~/stores/selectionStore'
  import { useUiStore } from '~/stores/uiStore'
  import { useDeploymentStore, type DeploymentType } from '~/stores/deploymentStore'

  const props = defineProps<{
    clientIds: string[]
    disabled?: boolean
    compact?: boolean
    inline?: boolean
    showRename?: boolean
  }>()

  const emit = defineEmits<{
    'action-complete': [action: string, success: boolean]
  }>()

  const icons = useIcons()
  const closeIcon: string = icons.x
  const { t: $t } = useI18n()
  const { triggerOnDemand, triggerTimerEvent, sendNotification, rebootClients, shutdownClients, deleteClient, renameClient } =
    useApiHelpers()
  const selectionStore = useSelectionStore()
  const deploymentStore = useDeploymentStore()
  const { isReadOnly, canCreateClients } = useUserPermissions()
  const { locale } = useI18n()
  const actionMenuContainer = ref<HTMLElement | null>(null)
  const actionMenuOpen = ref(false)
  const { eligibleClientIds: timerClientIds, disabled: timerDisabled } = useClientTimerEvent(() => props.clientIds, actionMenuOpen)

  function getActionMenuContent(): Element | null {
    const trigger = actionMenuContainer.value?.querySelector('[aria-controls]')
    const listboxId = trigger?.getAttribute('aria-controls')
    const listbox = listboxId ? actionMenuContainer.value?.ownerDocument.getElementById(listboxId) : null
    return listbox?.closest('[data-slot="content"]') ?? listbox ?? null
  }

  function isInsideActionMenu(target: EventTarget | null): boolean {
    return target instanceof Node && (!!actionMenuContainer.value?.contains(target) || !!getActionMenuContent()?.contains(target))
  }

  function closeActionMenuOnOutsideFocus(event: FocusEvent) {
    if (isInsideActionMenu(event.target)) return
    actionMenuOpen.value = false
    const target = event.target
    if (!(target instanceof HTMLElement)) return
    void nextTick(() => {
      if (target.isConnected) target.focus({ preventScroll: true })
    })
  }

  watch(
    actionMenuOpen,
    (open, _, onCleanup) => {
      if (!open) return
      const ownerDocument = actionMenuContainer.value?.ownerDocument
      if (!ownerDocument) return
      ownerDocument.addEventListener('focusin', closeActionMenuOnOutsideFocus, true)
      onCleanup(() => {
        ownerDocument.removeEventListener('focusin', closeActionMenuOnOutsideFocus, true)
      })
    },
    { flush: 'sync' },
  )

  type ActionMenuItem = { label: string; icon: string; image?: string; darkImage?: string }
  const menuItem = (i: unknown): ActionMenuItem => i as ActionMenuItem

  const confirmOpen = ref(false)
  const resultOpen = ref(false)
  // This dropdown is rendered once per table row, so the dialogs are only
  // instantiated after they have been opened for the first time.
  const confirmMounted = ref(false)
  const resultMounted = ref(false)
  const currentAction = ref<string>('')
  const loading = ref(false)
  const notifyText = ref('')
  const deployOptions = ref<{ username: string; password: string; type: DeploymentType }>({
    username: '',
    password: '',
    type: 'windows',
  })
  const actionResults = ref<Record<string, { success: boolean; skipped?: boolean; message?: string }>>({})
  const statusMessage = ref<{ type: 'success' | 'error' | 'warning'; message: string } | null>(null)
  const resultFilter = ref<'all' | 'failed' | 'succeeded' | 'info'>('failed')
  const actionResultDetails = computed(() => Object.entries(actionResults.value).map(([clientId, result]) => ({ clientId, ...result })))

  const renameHostname = ref('')
  const renameDomain = ref('')

  const osTypes = [
    { value: 'windows', label: 'Windows', icon: icons.windows },
    { value: 'linux', label: 'Linux', icon: icons.linux },
    { value: 'macos', label: 'macOS', icon: icons.apple },
  ] as const

  // Map each action to its translation key (reuses existing keys where possible).
  const actionLabelKeys: Record<string, string> = {
    onDemand: 'actions.fireOnDemand',
    timer: 'actions.fireTimer',
    notify: 'actions.notify',
    reboot: 'actions.reboot',
    shutdown: 'actions.shutdown',
    deployClientAgent: 'clients.deploy',
    rename: 'actions.rename',
    delete: 'common.delete',
  }
  function actionLabel(key: string) {
    return key ? $t(actionLabelKeys[key] ?? key) : ''
  }

  const allActions = [
    { key: 'onDemand', icon: icons.onDemand, color: 'text-(--color-info-soft-text)' },
    { key: 'timer', icon: icons.clock, color: 'text-(--color-info-soft-text)' },
    { key: 'notify', icon: icons.notify, color: 'text-(--color-info-soft-text)' },
    { key: 'reboot', icon: icons.reboot, color: 'text-(--color-warning-soft-text)' },
    { key: 'shutdown', icon: icons.shutdown, color: 'text-(--color-warning-soft-text)' },
    {
      key: 'deployClientAgent',
      icon: icons.deploy,
      image: 'opsi-client-agent.svg',
      darkImage: 'opsi-client-agent-light.svg',
      color: 'text-(--color-success-soft-text)',
    },
    { key: 'rename', icon: icons.pencilSquare, color: 'text-(--color-info-soft-text)' },
    { key: 'delete', icon: icons.delete, color: 'text-(--color-error-soft-text)' },
  ] as const

  const actions = computed(() => allActions.filter((a) => a.key !== 'rename' || (props.showRename && props.clientIds.length === 1)))

  const renameValidation = computed(() => {
    const hostname = renameHostname.value.trim()
    const domain = renameDomain.value.trim()
    if (!domain)
      return {
        color: undefined,
        message: '',
        domainMessage: String($t('clients.domainRequired')),
      }
    if (!hostname) return { color: undefined, message: '', domainMessage: '' }
    if (/^\d/.test(hostname))
      return {
        color: 'error',
        message: String($t('clients.validation.noNumber')),
        domainMessage: '',
      }
    const newId = hostname + '.' + domain
    if (props.clientIds.length === 1 && newId === props.clientIds[0])
      return {
        color: 'error',
        message: String($t('clients.validation.exists')),
        domainMessage: '',
      }
    return { color: undefined, message: '', domainMessage: '' }
  })

  const currentActionIcon = computed(() => {
    const action = allActions.find((a) => a.key === currentAction.value)
    return action?.icon || icons.info
  })

  const currentActionColor = computed(() => {
    const action = allActions.find((a) => a.key === currentAction.value)
    return action?.color || ''
  })

  const canExecute = computed(() => {
    if (currentAction.value === 'timer' && timerDisabled.value) return false
    if (currentAction.value === 'notify' && !notifyText.value.trim()) return false
    if (currentAction.value === 'deployClientAgent' && (!deployOptions.value.username || !deployOptions.value.password)) return false
    if (
      currentAction.value === 'rename' &&
      (!renameHostname.value.trim() || !renameDomain.value.trim() || !!renameValidation.value.message)
    )
      return false
    return true
  })

  const actionItems = computed(() => {
    const groups: Array<
      Array<{
        label: string
        value: string
        icon: string
        image?: string
        darkImage?: string
        disabled: boolean
      }>
    > = []
    const mainActions = actions.value.filter((a) => a.key !== 'rename' && a.key !== 'delete')
    const renameAction = actions.value.find((a) => a.key === 'rename')
    const deleteAction = actions.value.find((a) => a.key === 'delete')

    groups.push(
      mainActions.map((action) => ({
        label: actionLabel(action.key),
        value: action.key,
        icon: action.icon,
        image: 'image' in action ? action.image : undefined,
        darkImage: 'darkImage' in action ? action.darkImage : undefined,
        disabled: isReadOnly.value || (action.key === 'timer' && timerDisabled.value),
      })),
    )

    if (renameAction || deleteAction) {
      const group: (typeof groups)[0] = []
      if (renameAction) {
        group.push({
          label: actionLabel(renameAction.key),
          value: renameAction.key,
          icon: renameAction.icon,
          disabled: isReadOnly.value,
        })
      }
      if (deleteAction) {
        group.push({
          label: actionLabel(deleteAction.key),
          value: deleteAction.key,
          icon: deleteAction.icon,
          disabled: isReadOnly.value || !canCreateClients.value,
        })
      }
      groups.push(group)
    }

    return groups
  })

  // The select menu's model remains null; selecting an option dispatches its action.
  function handleActionSelect(value: unknown) {
    if (typeof value !== 'string') return
    const action = actionItems.value.flat().find((item) => item.value === value)
    if (action && !action.disabled) openConfirm(value)
  }

  function openConfirm(action: string) {
    currentAction.value = action
    notifyText.value = ''
    deployOptions.value = { username: '', password: '', type: 'windows' }
    statusMessage.value = null

    if (action === 'rename' && props.clientIds.length === 1) {
      const clientId = props.clientIds[0]!
      const dotIndex = clientId.indexOf('.')
      renameHostname.value = ''
      renameDomain.value = dotIndex > 0 ? clientId.substring(dotIndex + 1) : ''
    }

    confirmMounted.value = true
    void nextTick(() => {
      confirmOpen.value = true
    })
  }

  async function executeAction() {
    if (
      !confirmOpen.value ||
      !currentAction.value ||
      !props.clientIds.length ||
      isReadOnly.value ||
      loading.value ||
      !canExecute.value ||
      (currentAction.value === 'delete' && !canCreateClients.value)
    )
      return

    loading.value = true
    actionResults.value = {}

    try {
      type ClientActionResult = { success?: boolean; skipped?: boolean; error?: unknown; message?: string }
      let result: Record<string, ClientActionResult> = {}

      switch (currentAction.value) {
        case 'onDemand': {
          const res = await triggerOnDemand(props.clientIds)
          if (res.error) throw res.error
          result = res.data || {}
          break
        }

        case 'timer': {
          const eligibleIds = [...timerClientIds.value]
          const skippedIds = props.clientIds.filter((id) => !eligibleIds.includes(id))
          const res = await triggerTimerEvent(eligibleIds)
          if (res.error) throw res.error
          result = { ...res.data }
          for (const id of skippedIds) {
            result[id] = { success: false, skipped: true, message: String($t('actions.timerEventInactive')) }
          }
          break
        }

        case 'notify': {
          const res = await sendNotification(props.clientIds, notifyText.value)
          if (res.error) throw res.error
          result = res.data || {}
          break
        }

        case 'reboot': {
          const res = await rebootClients(props.clientIds)
          if (res.error) throw res.error
          result = res.data || {}
          break
        }

        case 'shutdown': {
          const res = await shutdownClients(props.clientIds)
          if (res.error) throw res.error
          result = res.data || {}
          break
        }

        case 'deployClientAgent': {
          const clientIds = [...props.clientIds]
          const options = {
            clients: clientIds,
            username: deployOptions.value.username,
            password: deployOptions.value.password,
            type: deployOptions.value.type,
          }
          confirmOpen.value = false
          deployOptions.value = { username: '', password: '', type: 'windows' }
          const success = await deploymentStore.deploy(options)
          emit('action-complete', 'deployClientAgent', success)
          return
        }

        case 'rename': {
          const clientId = props.clientIds[0]!
          const newHostId = `${renameHostname.value.trim()}.${renameDomain.value.trim()}`
          try {
            const res = await renameClient(clientId, newHostId)
            if (res?.error) throw res.error
            result[clientId] = { success: true, message: `→ ${newHostId}` }
            emit('action-complete', 'rename', true)
          } catch (e) {
            result[clientId] = { success: false, error: formatApiErrorMessage(e) }
            emit('action-complete', 'rename', false)
          }
          break
        }

        case 'delete':
          for (const clientId of props.clientIds) {
            try {
              await deleteClient(clientId)
              result[clientId] = { success: true }
            } catch (e) {
              result[clientId] = { success: false, error: formatApiErrorMessage(e) }
            }
          }
          selectionStore.setClients(selectionStore.selectedClients.filter((c) => !props.clientIds.includes(c)))
          break
      }

      const normalizedResults = normalizeActionResults(result)
      actionResults.value = Object.fromEntries(props.clientIds.map((id) => [id, normalizedResults[id] || { success: false }]))

      const failCount = Object.values(actionResults.value).filter((r) => !r.success && !r.skipped).length

      // Default to the failures view since that's what needs attention; fall back to all when nothing failed.
      resultFilter.value = failCount > 0 ? 'failed' : 'all'
      resultMounted.value = true
      void nextTick(() => {
        resultOpen.value = true
      })

      if (failCount === 0) {
        emit('action-complete', currentAction.value, true)
      }

      confirmOpen.value = false
    } catch (e) {
      statusMessage.value = {
        type: 'error',
        message: formatApiErrorMessage(e),
      }
    } finally {
      loading.value = false
    }
  }

  defineShortcuts(
    computed(() => {
      if (!confirmOpen.value && !resultOpen.value) return {}

      return {
        ctrl_escape: {
          usingInput: true,
          handler: (e: KeyboardEvent) => {
            e.preventDefault()
            if (resultOpen.value) resultOpen.value = false
            else confirmOpen.value = false
          },
        },
        ctrl_enter: confirmOpen.value
          ? {
              usingInput: true,
              handler: (e: KeyboardEvent) => {
                e.preventDefault()
                void executeAction()
              },
            }
          : undefined,
      }
    }),
  )
</script>
