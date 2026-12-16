<!--
  This file is part of the OPSI-WebGUI application.
  OPSI-WebGUI is the web-based management interface for OPSI.
  https://opsi.org/en/

  Copyright (c) UIB GmbH info@uib.de 2026
  All rights reserved.
  License: AGPL-3.0

  AdminHealthCheck - Health check results with expandable tree view and status indicators.
-->
<template>
  <CoreAppCard fill scrollable>
    <template #header>
      <div class="flex items-center justify-between">
        <h2 class="text-xs font-heading !font-bold uppercase tracking-wide m-0">{{ $t('diag.health') }}</h2>
        <span class="text-xs text-(--color-text-muted)">{{ filteredHealthData.length }} {{ $t('diag.checks') }}</span>
      </div>
    </template>
    <div v-if="loading" class="py-8">
      <CoreAppLoadingSpinner />
    </div>
    <div v-else class="space-y-1">
      <div v-for="item in filteredHealthData" :key="item.key" class="rounded-lg overflow-hidden">
        <div
          class="flex items-center gap-2 p-2 cursor-pointer transition-colors hover:bg-(--color-surface-hover) rounded-md"
          role="button"
          tabindex="0"
          @click="$emit('toggleExpand', item.key)"
          @keydown.enter="$emit('toggleExpand', item.key)"
          @keydown.space.prevent="$emit('toggleExpand', item.key)"
        >
          <CoreAppIcon
            v-if="item.children && item.children.length > 0"
            :name="expanded[item.key] ? icons.chevronDown : icons.chevronRight"
            class="w-3.5 h-3.5 shrink-0 text-(--color-text-muted)"
          />
          <div v-else class="w-4 shrink-0" />
          <CoreAppStatusBadge :status="getStatusType(item.status)" :label="item.status" class="shrink-0" />
          <div class="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-baseline sm:gap-2">
            <span class="font-medium text-sm leading-4 shrink-0 sm:truncate sm:max-w-[45%]" :title="item.description">
              {{ item.name }}
            </span>
            <span v-if="item.message" class="text-(--color-text-muted) text-xs truncate" :title="item.message">
              {{ item.message }}
            </span>
          </div>
        </div>
        <div v-if="item.children && item.children.length > 0 && expanded[item.key]" class="border-l border-(--color-border)">
          <div
            v-for="child in item.children"
            :key="child.key"
            class="flex items-center gap-2 py-1.5 px-2 pl-8 hover:bg-(--color-surface-hover) transition-colors rounded-md"
          >
            <CoreAppStatusBadge :status="getStatusType(child.status)" :label="child.status" class="shrink-0" />
            <div class="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-baseline sm:gap-2">
              <span class="font-medium text-sm shrink-0 sm:truncate sm:max-w-[45%]">{{ child.name }}</span>
              <span v-if="child.message" class="text-(--color-text-muted) text-xs truncate" :title="child.message">
                {{ child.message }}
              </span>
            </div>
          </div>
        </div>
      </div>
      <div v-if="filteredHealthData.length === 0" class="text-center py-8 text-(--color-text-muted)">
        {{ $t('common.noResults') }}
      </div>
    </div>
  </CoreAppCard>
</template>

<script setup lang="ts">
  const { t: $t } = useI18n()
  defineProps(['filteredHealthData', 'loading', 'stats', 'statusFilter', 'icons', 'expanded', 'getStatusType'])
  defineEmits(['toggleExpand', 'filterByStatus', 'clearStatusFilter'])
</script>
