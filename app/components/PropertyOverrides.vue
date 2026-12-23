<script setup lang="ts">
import { computed } from 'vue'
import type { Property } from '../model/document'
import { SETTING_GROUPS } from '../model/fields'
import {
  acceptedDefaults,
  assumptionsFor,
  doc,
  setDefaultSource,
  setOverride,
} from '../model/store'
import SettingField from './SettingField.vue'

const { property } = defineProps<{ property: Property }>()

/** Accepted defaults that only this property uses, so the Assumptions page has no source field. */
const accepted = computed(() => {
  const shared = acceptedDefaults()
  return acceptedDefaults(property).filter((key) => !shared.includes(key))
})
const groups = computed(() => {
  const { owner } = assumptionsFor(property)
  return SETTING_GROUPS.map((group) => {
    const settings = group.settings.filter((setting) => !setting.owner || setting.owner === owner)
    return {
      title: group.title,
      settings,
      changed: settings.filter((setting) => property.overrides[setting.key] !== undefined).length,
    }
  }).filter((group) => group.settings.length > 0)
})
</script>

<template>
  <section class="card stack">
    <div>
      <h2>Overrides</h2>
      <p class="muted">Leave a field blank to use the shared assumption shown in it.</p>
    </div>
    <details v-for="group in groups" :key="group.title">
      <summary>
        {{ group.title }}
        <span v-if="group.changed" class="badge">{{ group.changed }} changed</span>
      </summary>
      <div class="fields">
        <SettingField
          v-for="setting in group.settings"
          :key="setting.key"
          :setting="setting"
          :value="property.overrides[setting.key]"
          :shared="doc.assumptions[setting.key]"
          :source="
            accepted.includes(setting.key) ? (doc.defaultSources[setting.key] ?? '') : undefined
          "
          @change="setOverride(property, setting.key, $event)"
          @source="setDefaultSource(setting.key, $event)"
        />
      </div>
    </details>
  </section>
</template>

<style scoped>
.stack {
  gap: 12px;
}
.fields {
  padding: 14px 0 6px;
}
</style>
