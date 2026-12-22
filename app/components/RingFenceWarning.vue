<script setup lang="ts">
import { computed } from 'vue'
import type { Assumptions } from '../calc/types'
import { RING_FENCE_RATE } from '../config/tax'

const props = defineProps<{ assumptions: Assumptions }>()
const applies = computed(
  () =>
    props.assumptions.owner === 'personal' && props.assumptions.marginalRatePct >= RING_FENCE_RATE,
)
</script>

<template>
  <p v-if="applies" class="warning" role="note">
    <strong>Section 20A may apply.</strong>
    At a marginal rate of {{ RING_FENCE_RATE }}% or more, SARS can ring-fence rental losses, so they
    only reduce later rental profit.
    <template v-if="assumptions.personalLossesOffset">
      These results set losses against other income, so they may be too favourable.
    </template>
    <template v-else>These results already carry losses forward.</template>
  </p>
</template>
