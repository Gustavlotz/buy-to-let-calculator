<script setup lang="ts">
/** The frame around one area module. Until a module fills the slot, it is labelled as not built. */
defineProps<{ title: string; description: string }>()
</script>

<template>
  <section class="module">
    <div class="head">
      <h3>{{ title }}</h3>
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
</style>
