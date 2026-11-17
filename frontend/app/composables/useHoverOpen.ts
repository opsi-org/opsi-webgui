/*
 * This file is part of the OPSI-WebGUI application.
 * OPSI-WebGUI is the web-based management interface for OPSI.
 * https://opsi.org/en/
 *
 * Copyright (c) UIB GmbH info@uib.de 2026
 * All rights reserved.
 * License: AGPL-3.0
 *
 * useHoverOpen - Shared delayed hover state for popovers, selects, and menus.
 */
export interface UseHoverOpenOptions {
  openDelay?: number
  closeDelay?: number
}

export function useHoverOpen(options: UseHoverOpenOptions = {}) {
  const openDelay = options.openDelay ?? 120
  const closeDelay = options.closeDelay ?? 280

  const isOpen = ref(false)
  const triggerRef = ref<HTMLElement | null>(null)
  const openTimer = shallowRef<ReturnType<typeof setTimeout> | null>(null)
  let closeTimer: ReturnType<typeof setTimeout> | null = null

  function clearTimers() {
    if (openTimer.value) {
      clearTimeout(openTimer.value)
      openTimer.value = null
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
    if (isOpen.value || openTimer.value) return
    openTimer.value = setTimeout(() => {
      isOpen.value = true
      openTimer.value = null
    }, openDelay)
  }

  function ownContentEl(): Element | null {
    if (import.meta.server) return null
    const contentId = triggerRef.value?.querySelector('[aria-controls]')?.getAttribute('aria-controls')
    const content = contentId ? triggerRef.value?.ownerDocument.getElementById(contentId) : null
    return content?.closest('[data-slot="content"]') ?? content ?? null
  }

  function isPointerOverOwnTriggerOrContent(): boolean {
    if (import.meta.server) return false
    if (triggerRef.value?.matches(':hover')) return true
    return !!ownContentEl()?.matches(':hover')
  }

  function scheduleClose() {
    if (openTimer.value) {
      clearTimeout(openTimer.value)
      openTimer.value = null
    }
    if (!isOpen.value || closeTimer) return
    const check = () => {
      if (isPointerOverOwnTriggerOrContent()) {
        closeTimer = setTimeout(check, closeDelay)
        return
      }
      closeTimer = null
      isOpen.value = false
    }
    closeTimer = setTimeout(check, closeDelay)
  }

  function closeNow() {
    clearTimers()
    isOpen.value = false
  }

  watch(
    () => isOpen.value || openTimer.value !== null,
    (open, _, onCleanup) => {
      const ownerDocument = triggerRef.value?.ownerDocument
      if (!open || !ownerDocument) return

      const closeOutside = (event: Event) => {
        const target = event.target
        if (!(target instanceof Node) || triggerRef.value?.contains(target) || ownContentEl()?.contains(target)) return
        closeNow()
      }

      // Release focus before another overlay opens, rather than waiting for the hover delay.
      ownerDocument.addEventListener('pointerdown', closeOutside, true)
      ownerDocument.addEventListener('focusin', closeOutside, true)
      onCleanup(() => {
        ownerDocument.removeEventListener('pointerdown', closeOutside, true)
        ownerDocument.removeEventListener('focusin', closeOutside, true)
      })
    },
    { flush: 'sync' },
  )

  onUnmounted(clearTimers)

  return { isOpen, triggerRef, scheduleOpen, scheduleClose, closeNow }
}
