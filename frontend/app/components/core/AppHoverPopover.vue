<!--
  This file is part of the OPSI-WebGUI application.
  OPSI-WebGUI is the web-based management interface for OPSI.
  https://opsi.org/en/

  Copyright (c) UIB GmbH info@uib.de 2026
  All rights reserved.
  License: AGPL-3.0

  CoreAppHoverPopover - Interactive popover with click and keyboard support.
-->
<template>
  <UPopover v-model:open="isOpen" :content="contentProps" :ui="{ content: 'pointer-events-auto' }">
    <span class="inline-flex">
      <slot :open="isOpen" />
    </span>

    <template #content>
      <div
        class="flex flex-col gap-2 p-2.5 rounded bg-(--color-background) shadow-lg max-w-[calc(100vw-1rem)] max-sm:min-w-0!"
        :class="contentClass"
        role="dialog"
        :aria-label="title || ariaLabel"
        @keydown.esc="closeNow"
      >
        <h3
          v-if="title"
          class="m-0 text-xs !font-bold !normal-case !tracking-normal text-(--color-text)"
          :class="$slots['title-action'] ? 'flex items-center gap-1' : ''"
        >
          {{ title }}
          <slot name="title-action" />
        </h3>
        <slot name="content" />
      </div>
    </template>
  </UPopover>
</template>

<script setup lang="ts">
  const props = withDefaults(
    defineProps<{
      title?: string
      ariaLabel?: string
      contentClass?: string
      side?: 'top' | 'right' | 'bottom' | 'left'
      align?: 'start' | 'center' | 'end'
    }>(),
    {
      side: 'bottom',
      align: 'end',
    },
  )

  const isOpen = ref(false)
  const contentProps = computed(() => ({
    side: props.side,
    align: props.align,
  }))

  function closeNow() {
    isOpen.value = false
  }

  defineExpose({ close: closeNow })
</script>
