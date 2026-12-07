<template>
  <div class="rounded-md bg-white shadow-sm px-2 pb-0.5 border border-gray-50 mb-2 flex items-center justify-between">
    <div>
      <h1 class="text-base font-semibold text-primary-500">Analytics</h1>
      <p class="text-sm font-extralight leading-tight">How your applications are going, from live data</p>
    </div>
    <Button icon="pi pi-refresh" label="Refresh" size="small" severity="secondary" variant="text" :loading="loading" @click="load" />
  </div>

  <div v-if="loading && !data" class="flex items-center justify-center p-12"><i class="pi pi-spin pi-spinner text-2xl"></i></div>

  <template v-else-if="data">
    <!-- Headline numbers -->
    <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-3">
      <div v-for="t in tiles" :key="t.label" class="bg-white rounded-md shadow-sm border border-gray-50 p-3">
        <p class="text-xs text-gray-500">{{ t.label }}</p>
        <p class="text-2xl font-semibold text-gray-900 mt-1">{{ t.value }}</p>
        <p v-if="t.hint" class="text-xs text-gray-500 mt-0.5">{{ t.hint }}</p>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
      <div class="bg-white rounded-md shadow-sm border border-gray-50 p-4">
        <h3 class="text-sm font-semibold text-gray-900">Applications per day</h3>
        <p class="text-xs text-gray-500 mb-3">Last 30 days, by date added</p>
        <Chart type="bar" :data="dailyChart" :options="barOptions(true)" class="h-64" />
      </div>
      <div class="bg-white rounded-md shadow-sm border border-gray-50 p-4">
        <h3 class="text-sm font-semibold text-gray-900">Applications per month</h3>
        <p class="text-xs text-gray-500 mb-3">Last 12 months</p>
        <Chart type="line" :data="monthlyChart" :options="lineOptions" class="h-64" />
      </div>

      <div v-for="b in breakdowns" :key="b.title" class="bg-white rounded-md shadow-sm border border-gray-50 p-4">
        <h3 class="text-sm font-semibold text-gray-900">{{ b.title }}</h3>
        <p class="text-xs text-gray-500 mb-3">{{ b.subtitle }}</p>
        <Chart v-if="b.labels.length" type="bar" :data="single(b)" :options="barOptions(false, true)" :style="{ height: `${Math.max(140, b.labels.length * 34 + 40)}px` }" />
        <p v-else class="text-sm text-gray-500 py-8 text-center">No data yet</p>
        <details class="mt-2 text-xs text-gray-600">
          <summary class="cursor-pointer">View as table</summary>
          <table class="mt-2 w-full"><tbody>
            <tr v-for="(l, i) in b.labels" :key="l" class="border-t border-gray-100"><td class="py-1">{{ l }}</td><td class="py-1 text-right">{{ b.values[i] }}</td></tr>
          </tbody></table>
        </details>
      </div>
    </div>
  </template>

  <div v-else class="bg-white rounded-md shadow-sm p-8 text-center text-sm text-gray-500">Could not load analytics. Try Refresh.</div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { Button } from 'primevue'
import Chart from 'primevue/chart'
import { analyticsAPI } from '@/api/analytics'

// Validated default categorical palette (dataviz skill): slot 1 blue, slot 2 orange
const JOBS = '#257de0'
const SCHOLARSHIPS = '#f47230'
const TEXT_2 = '#666666'
const GRID = 'rgba(0,0,0,0.06)'

const data = ref(null)
const loading = ref(false)

const load = async () => {
  loading.value = true
  try {
    const { data: d } = await analyticsAPI.getDashboardAnalytics()
    data.value = d
  } catch {
    data.value = null
  } finally {
    loading.value = false
  }
}

const label = (k) => String(k).replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
const sumWhere = (obj, keys) => keys.reduce((n, k) => n + (obj?.[k] || 0), 0)

const tiles = computed(() => {
  const d = data.value || {}
  const j = d.job_applications || {}
  const s = d.scholarship_applications || {}
  const replies = d.job_replies || {}
  const applied = sumWhere(j.by_status, ['applied', 'screening', 'interview', 'accepted', 'rejected'])
  const answered = sumWhere(replies, ['replied', 'interview', 'rejected', 'offer'])
  const thisMonth = (d.monthly?.jobs?.at(-1) || 0) + (d.monthly?.scholarships?.at(-1) || 0)
  return [
    { label: 'Job applications', value: j.total || 0, hint: `${applied} sent` },
    { label: 'Scholarships', value: s.total || 0, hint: `${s.by_status?.submitted || 0} submitted` },
    { label: 'Added this month', value: thisMonth },
    { label: 'Replies received', value: answered, hint: applied ? `${Math.round((answered / applied) * 100)}% of sent jobs` : '' },
    { label: 'Interviews', value: sumWhere(j.by_status, ['interview']) + sumWhere(replies, ['interview']) },
    { label: 'Opportunities', value: d.opportunities?.total || 0, hint: `${d.opportunities?.by_pipeline?.applied || 0} applied` },
  ]
})

const shortDay = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString([], { day: 'numeric', month: 'short' })
const shortMonth = (ym) => new Date(`${ym}-01T00:00:00`).toLocaleDateString([], { month: 'short', year: '2-digit' })

const bar = (labelText, values, color) => ({ label: labelText, data: values, backgroundColor: color, borderRadius: 4, borderSkipped: 'start', maxBarThickness: 18 })

const dailyChart = computed(() => ({
  labels: (data.value?.daily?.labels || []).map(shortDay),
  datasets: [bar('Jobs', data.value?.daily?.jobs || [], JOBS), bar('Scholarships', data.value?.daily?.scholarships || [], SCHOLARSHIPS)],
}))

const line = (labelText, values, color) => ({ label: labelText, data: values, borderColor: color, backgroundColor: color, borderWidth: 2, pointRadius: 4, pointHoverRadius: 6, tension: 0.25 })
const monthlyChart = computed(() => ({
  labels: (data.value?.monthly?.labels || []).map(shortMonth),
  datasets: [line('Jobs', data.value?.monthly?.jobs || [], JOBS), line('Scholarships', data.value?.monthly?.scholarships || [], SCHOLARSHIPS)],
}))

const toPairs = (obj) => Object.entries(obj || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
const breakdowns = computed(() => {
  const d = data.value || {}
  return [
    { title: 'Job applications by status', subtitle: 'Where each job application stands', pairs: toPairs(d.job_applications?.by_status), color: JOBS },
    { title: 'Replies from employers', subtitle: 'Reply status on job applications', pairs: toPairs(d.job_replies), color: JOBS },
    { title: 'Scholarships by status', subtitle: 'Where each scholarship application stands', pairs: toPairs(d.scholarship_applications?.by_status), color: SCHOLARSHIPS },
    { title: 'Opportunities pipeline', subtitle: 'New, saved, applied or dismissed', pairs: toPairs(d.opportunities?.by_pipeline), color: JOBS },
    { title: 'Where jobs were found', subtitle: 'Job applications by platform', pairs: toPairs(d.job_platforms), color: JOBS },
  ].map((b) => ({ ...b, labels: b.pairs.map(([k]) => label(k)), values: b.pairs.map(([, v]) => v) }))
})
const single = (b) => ({ labels: b.labels, datasets: [{ ...bar(b.title, b.values, b.color), maxBarThickness: 22 }] })

const axis = { grid: { color: GRID }, ticks: { color: TEXT_2, precision: 0 }, border: { display: false } }
const barOptions = (legend, horizontal = false) => ({
  indexAxis: horizontal ? 'y' : 'x',
  responsive: true,
  maintainAspectRatio: false,
  interaction: { mode: 'index', intersect: false },
  plugins: { legend: { display: legend, position: 'top', align: 'start', labels: { color: TEXT_2, usePointStyle: true, boxWidth: 8 } } },
  scales: {
    x: { ...axis, grid: { display: horizontal, color: GRID }, beginAtZero: true },
    y: { ...axis, grid: { display: !horizontal, color: GRID }, beginAtZero: true },
  },
})
const lineOptions = {
  responsive: true,
  maintainAspectRatio: false,
  interaction: { mode: 'index', intersect: false },
  plugins: { legend: { position: 'top', align: 'start', labels: { color: TEXT_2, usePointStyle: true, boxWidth: 8 } } },
  scales: { x: { ...axis, grid: { display: false } }, y: { ...axis, beginAtZero: true } },
}

onMounted(load)
</script>
