<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import OutdatedRates from '../components/OutdatedRates.vue'
import RingFenceWarning from '../components/RingFenceWarning.vue'
import SettingField from '../components/SettingField.vue'
import { officialTariffSources } from '../config/officialTariffs'
import { ratesToRecheck } from '../config/tariffTypes'
import { TAX_SOURCES } from '../config/tax'
import { localToday } from '../format'
import { SETTING_GROUPS, type Setting } from '../model/fields'
import {
  acceptedDefaults,
  acceptedWithoutSource,
  confirmSetting,
  doc,
  setAssumption,
  setDefaultSource,
  unconfirmedSettings,
} from '../model/store'

const heading = useTemplateRef<HTMLElement>('heading')
const waiting = computed(() => unconfirmedSettings())
const accepted = computed(() => acceptedDefaults())
const unsourced = computed(() => acceptedWithoutSource().length)
const groups = computed(() =>
  SETTING_GROUPS.map(({ title, settings }) => {
    const shown = settings.filter((s) => !s.owner || s.owner === doc.value.assumptions.owner)
    return { title, settings: shown, waiting: shown.filter((s) => waiting.value.includes(s.key)) }
  }).filter((group) => group.settings.length > 0),
)
function accept(settings: Setting[]): void {
  for (const { key } of settings) confirmSetting(key)
}
const sources = [...officialTariffSources, ...TAX_SOURCES]
const toRecheck = ratesToRecheck(sources, localToday())
</script>

<template>
  <div class="stack">
    <div>
      <h1 ref="heading" tabindex="-1">Assumptions</h1>
      <p class="muted">Shared by every property, unless a property overrides them.</p>
    </div>
    <output class="warning" aria-label="Placeholder settings">
      <template v-if="waiting.length">
        {{ waiting.length }} {{ waiting.length === 1 ? 'setting is' : 'settings are' }} still a
        placeholder. Change each one to your own figure, or accept it.
      </template>
      <template v-else>You have changed or accepted every placeholder.</template>
      <template v-if="unsourced">
        {{ unsourced }} {{ unsourced === 1 ? 'setting is' : 'settings are' }} accepted, no source.
        Change the value or add a source to remove that label.
      </template>
    </output>
    <p v-if="toRecheck.length" class="warning" role="note">
      <strong>These rates may be out of date:</strong>
      {{ toRecheck.map(({ what }) => what).join(', ') }}. Compare them with their sources in the
      table below.
    </p>
    <OutdatedRates :property="null" @cleared="heading?.focus()" />
    <RingFenceWarning :assumptions="doc.assumptions" />

    <section v-for="group in groups" :key="group.title" class="card stack">
      <div class="head">
        <h2>{{ group.title }}</h2>
        <button
          v-if="group.waiting.length > 1"
          type="button"
          class="link muted"
          @click="accept(group.waiting)"
        >
          Accept these {{ group.waiting.length }} placeholders
        </button>
      </div>
      <div class="fields">
        <SettingField
          v-for="setting in group.settings"
          :key="setting.key"
          :setting="setting"
          :value="doc.assumptions[setting.key]"
          :is-placeholder="waiting.includes(setting.key)"
          :source="
            accepted.includes(setting.key) ? (doc.defaultSources[setting.key] ?? '') : undefined
          "
          @change="setAssumption(setting.key, $event)"
          @accept="confirmSetting(setting.key)"
          @source="setDefaultSource(setting.key, $event)"
        />
      </div>
    </section>

    <section class="card stack">
      <h2>Where the rates come from</h2>
      <div class="table-scroll" tabindex="0" role="region" aria-label="Sources">
        <table>
          <thead>
            <tr>
              <th scope="col">Rate</th>
              <th scope="col" class="text">Value</th>
              <th scope="col" class="text">Source</th>
              <th scope="col" class="text">Checked</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in sources" :key="item.what">
              <th scope="row">{{ item.what }}</th>
              <td class="text">{{ item.value }}</td>
              <td class="text">
                <a :href="item.url" target="_blank" rel="noopener noreferrer">{{ item.source }}</a>
                <span v-if="item.note" class="muted note">{{ item.note }}</span>
              </td>
              <td class="text date">{{ item.checkedOn }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<style scoped>
.note {
  display: block;
}
.date {
  white-space: nowrap;
}
</style>
