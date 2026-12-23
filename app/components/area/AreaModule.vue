<script setup lang="ts">
/** The frame around one area module, or a part of one. Until the slot is filled, it is labelled as not built. */
defineProps<{ title: string; description: string; isPart?: boolean }>()
</script>

<template>
  <section class="module" :class="isPart ? 'part' : 'card'">
    <div class="head">
      <component :is="isPart ? 'h3' : 'h2'">{{ title }}</component>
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
}
.part {
  margin-top: 10px;
  padding-top: 16px;
  border-top: 1px solid var(--line);
}
h3 {
  font-size: 17px;
}
</style>
