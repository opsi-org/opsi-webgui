<!--
  This file is part of the OPSI-WebGUI application.
  OPSI-WebGUI is the web-based management interface for OPSI.
  https://opsi.org/en/

  Copyright (c) UIB GmbH info@uib.de 2026
  All rights reserved.
  License: AGPL-3.0

  CoreAppHoverPopover - Hover-enabled popover with click and keyboard support.
-->
<template>
  <UPopover v-model:open="isOpen" :content="contentProps" :ui="{ content: 'pointer-events-auto' }">
    <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -- wrapper only adds hover/escape handling around the interactive trigger it contains -->
    <span ref="triggerRef" class="inline-flex" @pointerenter="scheduleOpen" @pointerleave="scheduleClose" @keydown.esc="closeNow">
      <slot :open="isOpen" />
    </span>

    <template #content>
      <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -- dialog container only tracks hover and Escape so the popover stays open while it is used -->
      <div
        ref="contentRef"
        class="flex flex-col gap-2 p-2.5 rounded bg-(--color-background) shadow-lg max-w-[calc(100vw-1rem)] max-sm:min-w-0!"
        :class="contentClass"
        role="dialog"
        :aria-label="title || ariaLabel"
        @pointerenter="cancelClose"
        @pointerleave="scheduleClose"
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
      openDelay?: number
      closeDelay?: number
    }>(),
    {
      side: 'bottom',
      align: 'end',
      openDelay: 120,
      closeDelay: 280,
    },
  )

  const isOpen = ref(false)
  const openedByPointer = ref(false)
  const triggerRef = ref<HTMLElement | null>(null)
  const contentRef = ref<HTMLElement | null>(null)
  let openTimer: ReturnType<typeof setTimeout> | null = null
  let closeTimer: ReturnType<typeof setTimeout> | null = null

  const contentProps = computed(() => ({
    side: props.side,
    align: props.align,
    onOpenAutoFocus: (event: Event) => {
      if (openedByPointer.value) event.preventDefault()
    },
    onCloseAutoFocus: (event: Event) => {
      if (openedByPointer.value) event.preventDefault()
    },
  }))

  function clearTimers() {
    if (openTimer) {
      clearTimeout(openTimer)
      openTimer = null
    }
    if (closeTimer) {
      clearTimeout(closeTimer)
      closeTimer = null
    }
  }

  function scheduleOpen() {
    if (closeTimer) {
      clearTimeout(closeTimer)
      closeTimer = null
    }
    if (isOpen.value || openTimer) return
    openTimer = setTimeout(() => {
      openTimer = null
      openedByPointer.value = true
      isOpen.value = true
    }, props.openDelay)
  }

  function cancelClose() {
    if (closeTimer) {
      clearTimeout(closeTimer)
      closeTimer = null
    }
  }

  function scheduleClose() {
    if (openTimer) {
      clearTimeout(openTimer)
      openTimer = null
    }
    if (!isOpen.value || closeTimer) return
    closeTimer = setTimeout(() => {
      closeTimer = null
      // Nested overlays render in their own portal, so the pointer "leaves" this popover.
      // Selecting an option may close an overlay before this timeout re-checks, but focus
      // then lands back on an element inside the trigger/content, so check that too.
      if (nestedOverlayOpen() || (!openedByPointer.value && focusStillInside())) {
        scheduleClose()
        return
      }
      isOpen.value = false
    }, props.closeDelay)
  }

  function nestedOverlayOpen(): boolean {
    if (import.meta.server) return false
    return !!document.querySelector('[role="listbox"], [role="menu"], [role="tooltip"]')
  }

  function focusStillInside(): boolean {
    if (import.meta.server) return false
    const active = document.activeElement
    if (!active || active === document.body) return false
    return !!(triggerRef.value?.contains(active) || contentRef.value?.contains(active))
  }

  function closeNow() {
    clearTimers()
    isOpen.value = false
  }

  watch(isOpen, (open) => {
    if (!open) openedByPointer.value = false
  })

  onUnmounted(clearTimers)

  defineExpose({ close: closeNow })
</script>
