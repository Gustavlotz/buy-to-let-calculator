<script setup lang="ts">
import VerdictBadge from './VerdictBadge.vue'
import { describeCounts, describeReview, type Review } from '../model/checklist'

defineProps<{ review: Review }>()
</script>

<template>
  <div class="review">
    <VerdictBadge :verdict="review.verdict" :label="describeReview(review)" />
    <span class="muted">{{ describeCounts(review) }}</span>
  </div>
</template>

<style scoped>
.review {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
}
</style>
