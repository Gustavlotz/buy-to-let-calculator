<script setup lang="ts">
import type { Verdict } from '../calc/rules'
import { VERDICTS } from '../model/metrics'

defineProps<{
  verdict: Verdict
  /** Replaces the text about the calculator rules. */
  label?: string
}>()
</script>

<template>
  <span class="badge" :class="verdict">
    <span aria-hidden="true">{{ VERDICTS[verdict].icon }}</span>
    {{ label ?? VERDICTS[verdict].label }}
  </span>
</template>
