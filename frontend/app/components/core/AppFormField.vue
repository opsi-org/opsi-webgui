<!--
  This file is part of the OPSI-WebGUI application.
  OPSI-WebGUI is the web-based management interface for OPSI.
  https://opsi.org/en/

  Copyright (c) UIB GmbH info@uib.de 2026
  All rights reserved.
  License: AGPL-3.0

  CoreAppFormField - UI library wrapper for form field rendering.
-->
<template>
  <UFormField v-bind="$attrs" :label="displayLabel" orientation="vertical">
    <template v-for="(_, name) in $slots" :key="name" #[name]="slotData">
      <slot :name="name" v-bind="slotData || {}" />
    </template>
  </UFormField>
</template>

<script setup lang="ts">
  defineOptions({ inheritAttrs: false })

  const props = withDefaults(
    defineProps<{
      label?: string
      optional?: boolean
      required?: boolean
    }>(),
    {
      label: '',
      optional: false,
      required: false,
    },
  )

  const { t } = useI18n()
  const displayLabel = computed(() => (props.optional ? `${props.label} (${String(t('common.optional'))})` : props.label))
</script>
