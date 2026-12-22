<script setup lang="ts">
import type { RuleResult } from '../calc/rules'
import { VERDICTS, describeRule } from '../model/metrics'

defineProps<{ rules: RuleResult[] }>()
</script>

<template>
  <ul>
    <li v-for="rule in rules" :key="rule.key">
      <span class="icon" :class="rule.status" aria-hidden="true">{{
        VERDICTS[rule.status].icon
      }}</span>
      <span>
        <span class="sr-only"
          >{{ { pass: 'Passes', fail: 'Fails', incomplete: 'Needs a limit' }[rule.status] }}:
        </span>
        <strong>{{ describeRule(rule).label }}</strong>
        <span class="detail">{{ describeRule(rule).detail }}</span>
      </span>
    </li>
  </ul>
</template>

<style scoped>
ul {
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 15px;
}
li {
  display: grid;
  grid-template-columns: 24px 1fr;
  gap: 10px;
}
strong {
  display: block;
  font-weight: 500;
}
.detail {
  color: var(--soft);
  font-size: 14px;
}
.icon {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: #eef1f5;
  text-align: center;
  font-size: 13px;
  line-height: 24px;
}
.icon.pass {
  background: var(--positive-soft);
  color: var(--positive);
}
.icon.fail {
  background: var(--negative-soft);
  color: var(--negative);
}
</style>
