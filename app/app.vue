<script setup lang="ts">
import { exportDocument, importDocument, notice } from './model/store'

const TABS = [
  { to: '/', label: 'Properties' },
  { to: '/screen', label: 'Quick screen' },
  { to: '/compare', label: 'Compare' },
  { to: '/assumptions', label: 'Assumptions' },
  { to: '/rules', label: 'Rules and stress' },
]
const route = useRoute()
const isCurrent = (to: string): boolean =>
  route.path === to || (to === '/' && route.path.startsWith('/properties/'))
const filePicker = ref<HTMLInputElement>()

async function onFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (file) await importDocument(file)
  // Lets the same file be picked again.
  input.value = ''
}
</script>

<template>
  <header>
    <div class="top">
      <p class="brand">Rental property calculator</p>
      <div class="actions">
        <button type="button" class="button" @click="filePicker?.click()">Import</button>
        <button type="button" class="button" @click="exportDocument">Export</button>
        <input
          ref="filePicker"
          type="file"
          accept=".json,application/json"
          aria-label="File to import"
          hidden
          @change="onFile"
        />
      </div>
    </div>
    <nav aria-label="Sections">
      <NuxtLink
        v-for="tab in TABS"
        :key="tab.to"
        :to="tab.to"
        :aria-current="isCurrent(tab.to) ? 'page' : undefined"
      >
        {{ tab.label }}
      </NuxtLink>
    </nav>
  </header>

  <main>
    <div v-if="notice" class="warning notice" role="alert">
      <span>{{ notice }}</span>
      <button type="button" class="link" @click="notice = null">Dismiss</button>
    </div>
    <NuxtPage />
  </main>

  <footer class="muted">
    Decision support, not tax or financial advice. Have a trust tax specialist check the trust deed,
    the funding method and the tax formulas before you rely on these results. Your data stays in
    this browser.
  </footer>
</template>

<style scoped>
header,
main,
footer {
  max-width: 1240px;
  margin: 0 auto;
  padding: 20px 24px;
}
header {
  padding-bottom: 0;
}
.top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.brand {
  font-family: var(--serif);
  font-size: 22px;
}
nav {
  display: flex;
  gap: 22px;
  margin-top: 12px;
  overflow-x: auto;
  border-bottom: 1px solid #ddd6c6;
}
nav a {
  flex: none;
  padding: 10px 0;
  border-bottom: 3px solid transparent;
  color: var(--soft);
  text-decoration: none;
}
nav a:focus-visible {
  outline-offset: -2px;
}
nav a[aria-current] {
  border-bottom-color: var(--gold-deep);
  color: var(--ink);
  font-weight: 500;
}
.notice {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 20px;
  overflow-wrap: anywhere;
}
footer {
  padding-bottom: 40px;
}
@media (max-width: 520px) {
  header,
  main,
  footer {
    padding-left: 14px;
    padding-right: 14px;
  }
  nav {
    gap: 18px;
  }
}
</style>
