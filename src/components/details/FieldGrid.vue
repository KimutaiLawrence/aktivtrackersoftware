<template>
  <div>
    <div v-for="group in visibleGroups" :key="group.title" class="mb-6 last:mb-0">
      <h4 class="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-3">{{ group.title }}</h4>
      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-4">
        <div v-for="f in group.items" :key="f.key" :class="{ 'md:col-span-2 xl:col-span-3': f.wide }">
          <label class="text-xs font-medium text-gray-500">{{ f.label }}</label>
          <a
            v-if="f.kind === 'link'"
            :href="f.value"
            target="_blank"
            rel="noopener"
            class="text-sm text-primary-500 hover:underline mt-0.5 block break-all"
          >{{ f.value }}</a>
          <a v-else-if="f.kind === 'email'" :href="`mailto:${f.value}`" class="text-sm text-primary-500 hover:underline mt-0.5 block break-all">{{ f.value }}</a>
          <p v-else class="text-sm text-gray-900 mt-0.5 whitespace-pre-wrap break-words">{{ f.display }}</p>
        </div>
      </div>
    </div>
    <p v-if="!visibleGroups.length" class="text-sm text-gray-500">Nothing recorded yet.</p>
  </div>
</template>

<script setup>
import { computed } from 'vue'

/**
 * Shows every non-empty field of a record, grouped and labelled.
 * groups: [{ title, fields: [key | { key, label, type, wide }] }]
 * Fields not listed in any group are shown under "Other".
 */
const props = defineProps({
  record: { type: Object, required: true },
  groups: { type: Array, default: () => [] },
  hide: { type: Array, default: () => [] },
})

const HIDDEN = new Set(['id', 'user_id', 'university_id', 'company_id', 'application_log', ...props.hide])

const humanize = (k) => k.replace(/_/g, ' ').replace(/\b(url|cv|id|gpa|gre|toefl|ielts|gmat)\b/gi, (m) => m.toUpperCase()).replace(/^\w/, (c) => c.toUpperCase())

const isEmpty = (v) => v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)

const fmt = (key, value, type) => {
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  const t = type || (/_(at)$/.test(key) ? 'datetime' : /(_date|deadline)$/.test(key) ? 'date' : null)
  if (t === 'datetime' && value) return new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
  if (t === 'date' && value) return new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString([], { dateStyle: 'medium' })
  if (key === 'match_score') return `${value}%`
  if (typeof value === 'string' && /^[a-z]+(_[a-z]+)+$/.test(value)) return value.replace(/_/g, ' ')
  if (typeof value === 'object') return JSON.stringify(value, null, 2)
  return String(value)
}

const kindOf = (key, value) => {
  if (typeof value !== 'string') return 'text'
  if (/^https?:\/\//.test(value)) return 'link'
  if (/email$/.test(key) && /@/.test(value)) return 'email'
  return 'text'
}

const visibleGroups = computed(() => {
  const r = props.record || {}
  const used = new Set()
  const build = (fields) =>
    fields
      .map((f) => (typeof f === 'string' ? { key: f } : f))
      .filter((f) => {
        used.add(f.key)
        return !HIDDEN.has(f.key) && !isEmpty(r[f.key])
      })
      .map((f) => ({
        key: f.key,
        label: f.label || humanize(f.key),
        wide: f.wide ?? (typeof r[f.key] === 'string' && r[f.key].length > 120),
        kind: kindOf(f.key, r[f.key]),
        value: r[f.key],
        display: fmt(f.key, r[f.key], f.type),
      }))

  const out = props.groups.map((g) => ({ title: g.title, items: build(g.fields) }))
  const rest = Object.keys(r).filter((k) => !used.has(k))
  out.push({ title: 'Other', items: build(rest) })
  return out.filter((g) => g.items.length)
})
</script>
