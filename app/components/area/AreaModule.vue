<script setup lang="ts">
/** The frame around one area module, or a part of one. Until the slot is filled, it is labelled as not built. */
defineProps<{ title: string; description: string; isPart?: boolean }>()
</script>

<template>
  <section class="module" :class="{ part: isPart }">
    <div class="head">
      <component :is="isPart ? 'h4' : 'h3'">{{ title }}</component>
      <span v-if="!$slots.default" class="badge">Not built yet</span>
    </div>
    <p class="muted">{{ description }}</p>
    <slot />
  </section>
</template>

<style scoped>
.module {
  display: grid;
  gap: 4px;
  padding-top: 14px;
  border-top: 1px solid var(--line);
}
.part {
  padding-top: 8px;
  border-top: 0;
}
h4 {
  margin: 0;
  font-size: 14px;
}
</style>
