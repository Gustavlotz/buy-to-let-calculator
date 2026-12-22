<script setup lang="ts">
import type { Verdict } from '../calc/rules'
import { VERDICTS } from '../model/metrics'

defineProps<{ verdict: Verdict }>()
</script>

<template>
  <span class="badge" :class="verdict">
    <span aria-hidden="true">{{ VERDICTS[verdict].icon }}</span> {{ VERDICTS[verdict].label }}
  </span>
</template>
