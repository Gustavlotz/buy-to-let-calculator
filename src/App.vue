<script setup lang="ts">
import { ref } from 'vue'
import { exportDocument, importDocument, notice } from './model/store'
import AssumptionsView from './views/AssumptionsView.vue'
import CompareView from './views/CompareView.vue'
import PropertiesView from './views/PropertiesView.vue'
import RulesView from './views/RulesView.vue'

const TABS = {
  properties: { label: 'Properties', view: PropertiesView },
  compare: { label: 'Compare', view: CompareView },
  assumptions: { label: 'Assumptions', view: AssumptionsView },
  rules: { label: 'Rules and stress', view: RulesView },
}
type Tab = keyof typeof TABS
const tab = ref<Tab>('properties')
const filePicker = ref<HTMLInputElement>()

function show(next: Tab): void {
  tab.value = next
  window.scrollTo(0, 0)
}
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
        <input ref="filePicker" type="file" accept=".json,application/json" hidden @change="onFile" />
      </div>
    </div>
    <nav aria-label="Sections">
      <button
        v-for="(item, key) in TABS"
        :key="key"
        type="button"
        :aria-current="tab === key ? 'page' : undefined"
        @click="show(key)"
      >
        {{ item.label }}
      </button>
    </nav>
  </header>

  <main>
    <div v-if="notice" class="warning notice" role="alert">
      <span>{{ notice }}</span>
      <button type="button" class="link" @click="notice = null">Dismiss</button>
    </div>
    <KeepAlive>
      <component :is="TABS[tab].view" @assumptions="show('assumptions')" />
    </KeepAlive>
  </main>

  <footer class="muted">
    Decision support, not tax or financial advice. Have a trust tax specialist check the trust deed, the
    funding method and the tax formulas before you rely on these results. Your data stays in this browser.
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
nav button {
  flex: none;
  padding: 10px 0;
  border: 0;
  border-bottom: 3px solid transparent;
  background: none;
  color: var(--soft);
  cursor: pointer;
}
nav button:focus-visible {
  outline-offset: -2px;
}
nav button[aria-current] {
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
