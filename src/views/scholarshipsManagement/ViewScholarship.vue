<template>
  <div class="rounded-md bg-white shadow-sm px-2 pb-0.5 border border-gray-50 mb-2">
    <div class="flex items-center justify-between gap-2">
      <div class="min-w-0">
        <h1 class="text-base font-semibold text-primary-500 truncate">{{ s?.program_name || 'Scholarship application' }}</h1>
        <p class="text-sm font-extralight leading-tight truncate">{{ s?.institution }}<span v-if="s?.scholarship_name"> · {{ s.scholarship_name }}</span></p>
      </div>
      <div class="flex gap-2 shrink-0">
        <Button v-if="s && !editing" icon="pi pi-pencil" label="Edit" size="small" severity="secondary" @click="startEdit" />
        <Button icon="pi pi-arrow-left" label="Back" size="small" class="bg-primary-500 text-white" @click="router.push({ name: 'scholarships' })" />
      </div>
    </div>
  </div>

  <div v-if="loading" class="flex items-center justify-center p-8">
    <i class="pi pi-spin pi-spinner text-2xl"></i>
  </div>

  <template v-else-if="s">
    <!-- Edit mode -->
    <div v-if="editing" class="bg-white rounded-md shadow-sm p-4">
      <div v-for="group in EDIT_GROUPS" :key="group.title" class="mb-6">
        <h4 class="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-3">{{ group.title }}</h4>
        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          <div v-for="f in group.fields" :key="f.key" :class="{ 'md:col-span-2 xl:col-span-3': f.type === 'textarea' }">
            <label class="text-xs font-medium text-gray-600">{{ f.label }}</label>
            <Select v-if="f.type === 'select'" v-model="form[f.key]" :options="f.options" optionLabel="label" optionValue="value" showClear class="w-full !text-sm" />
            <DatePicker v-else-if="f.type === 'date'" v-model="form[f.key]" dateFormat="yy-mm-dd" showIcon showButtonBar class="w-full !text-sm" />
            <DatePicker v-else-if="f.type === 'datetime'" v-model="form[f.key]" showTime hourFormat="24" showIcon showButtonBar class="w-full !text-sm" />
            <InputNumber v-else-if="f.type === 'number'" v-model="form[f.key]" :min="f.min" :max="f.max" :maxFractionDigits="2" class="w-full !text-sm" />
            <div v-else-if="f.type === 'bool'" class="pt-2"><ToggleSwitch v-model="form[f.key]" /></div>
            <Textarea v-else-if="f.type === 'textarea'" v-model="form[f.key]" rows="4" autoResize class="w-full !text-sm" />
            <InputText v-else v-model="form[f.key]" class="w-full !text-sm" />
          </div>
        </div>
      </div>
      <div class="flex gap-2">
        <Button label="Save changes" icon="pi pi-save" size="small" :loading="saving" @click="saveEdit" />
        <Button label="Cancel" icon="pi pi-times" size="small" severity="secondary" variant="text" @click="cancelEdit" />
      </div>
    </div>

    <!-- View mode -->
    <div v-else class="bg-white rounded-md shadow-sm">
      <Tabs v-model:value="activeTab">
        <TabList>
          <Tab value="overview">Overview</Tab>
          <Tab value="log">Application log</Tab>
          <Tab value="all">All details</Tab>
        </TabList>
        <TabPanels>
          <TabPanel value="overview">
            <div class="p-4 flex flex-col gap-5">
              <div class="flex flex-wrap gap-2 items-center">
                <Tag :value="label(s.status)" :severity="statusSeverity(s.status)" />
                <Tag v-if="s.priority" :value="`${s.priority} priority`" severity="secondary" />
                <Tag v-if="s.reply_status && s.reply_status !== 'none'" :value="`Reply: ${label(s.reply_status)}`" severity="info" />
                <Tag v-if="deadlineInfo" :value="deadlineInfo.text" :severity="deadlineInfo.severity" />
                <span v-if="s.match_score != null" class="text-xs text-gray-500">Match {{ s.match_score }}%</span>
              </div>

              <div v-if="s.next_action" class="rounded border border-amber-200 bg-amber-50 p-3">
                <p class="text-xs font-semibold text-amber-800">Next step<span v-if="s.next_action_date"> · {{ fmtDate(s.next_action_date) }}</span></p>
                <p class="text-sm text-amber-900 whitespace-pre-wrap">{{ s.next_action }}</p>
              </div>

              <div class="flex flex-wrap gap-2">
                <Button v-if="portalUrl" as="a" :href="portalUrl" target="_blank" rel="noopener" icon="pi pi-external-link" label="Open portal" size="small" />
                <Button v-if="s.program_url && s.program_url !== portalUrl" as="a" :href="s.program_url" target="_blank" rel="noopener" icon="pi pi-globe" label="Programme page" size="small" severity="secondary" />
                <Button v-if="s.email_thread_url" as="a" :href="s.email_thread_url" target="_blank" rel="noopener" icon="pi pi-envelope" label="Email thread" size="small" severity="secondary" />
              </div>

              <FieldGrid :record="s" :groups="OVERVIEW_GROUPS" :hide="overviewHidden" />
            </div>
          </TabPanel>

          <TabPanel value="log">
            <div class="p-4">
              <ApplicationLog v-model="s.application_log" :onSave="saveLog" />
            </div>
          </TabPanel>

          <TabPanel value="all">
            <div class="p-4">
              <FieldGrid :record="s" :groups="ALL_GROUPS" />
              <div class="mt-6 flex gap-2">
                <Button icon="pi pi-trash" label="Delete" size="small" severity="danger" variant="outlined" @click="remove" />
              </div>
            </div>
          </TabPanel>
        </TabPanels>
      </Tabs>
    </div>
  </template>

  <ConfirmDialog />
  <Toast />
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useToast } from 'primevue/usetoast'
import { useConfirm } from 'primevue/useconfirm'
import {
  Button, Tag, Tabs, TabList, Tab, TabPanels, TabPanel, ConfirmDialog, Toast,
  InputText, InputNumber, Textarea, Select, DatePicker, ToggleSwitch,
} from 'primevue'
import { scholarshipsAPI } from '@/api/scholarships'
import FieldGrid from '@/components/details/FieldGrid.vue'
import ApplicationLog from '@/components/details/ApplicationLog.vue'

const route = useRoute()
const router = useRouter()
const toast = useToast()
const confirm = useConfirm()

const s = ref(null)
const loading = ref(false)
const saving = ref(false)
const editing = ref(false)
const activeTab = ref(route.query.tab || 'overview')
const form = ref({})

const opts = (...vals) => vals.map((v) => ({ value: v, label: v.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) }))
const STATUS = opts('not_started', 'in_progress', 'submitted', 'under_review', 'interview', 'accepted', 'rejected', 'waitlisted', 'withdrawn', 'deferred')
const PRIORITY = opts('low', 'medium', 'high', 'urgent')
const DEGREE = opts('bachelors', 'masters', 'phd', 'postdoc', 'diploma', 'certificate', 'associate')
const FUNDING = opts('full_funding', 'partial_funding', 'tuition_waiver', 'stipend_only', 'merit_based', 'need_based', 'research_grant')
const REPLY = opts('none', 'awaiting', 'replied', 'interview', 'rejected', 'offer', 'no_response')

const EDIT_GROUPS = [
  { title: 'Programme', fields: [
    { key: 'program_name', label: 'Programme' }, { key: 'institution', label: 'Institution' },
    { key: 'degree_level', label: 'Degree level', type: 'select', options: DEGREE },
    { key: 'field_of_study', label: 'Field of study' }, { key: 'department', label: 'Department' },
    { key: 'country', label: 'Country' }, { key: 'city', label: 'City' },
    { key: 'program_url', label: 'Programme page' }, { key: 'application_portal_url', label: 'Application portal' },
  ] },
  { title: 'Scholarship', fields: [
    { key: 'scholarship_name', label: 'Scholarship' }, { key: 'scholarship_provider', label: 'Provider' },
    { key: 'scholarship_type', label: 'Type', type: 'select', options: FUNDING },
    { key: 'funding_amount', label: 'Funding amount', type: 'number' }, { key: 'funding_currency', label: 'Currency' },
    { key: 'monthly_stipend', label: 'Monthly stipend', type: 'number' },
    { key: 'covers_tuition', label: 'Covers tuition', type: 'bool' }, { key: 'covers_living_expenses', label: 'Covers living costs', type: 'bool' },
  ] },
  { title: 'Status and dates', fields: [
    { key: 'status', label: 'Status', type: 'select', options: STATUS },
    { key: 'priority', label: 'Priority', type: 'select', options: PRIORITY },
    { key: 'reply_status', label: 'Reply', type: 'select', options: REPLY },
    { key: 'submission_deadline', label: 'Deadline', type: 'date' }, { key: 'submitted_date', label: 'Submitted on', type: 'date' },
    { key: 'interview_at', label: 'Interview', type: 'datetime' }, { key: 'decision_date', label: 'Decision date', type: 'date' },
    { key: 'program_start_date', label: 'Programme starts', type: 'date' },
    { key: 'next_action_date', label: 'Next step date', type: 'date' },
    { key: 'next_action', label: 'Next step', type: 'textarea' },
  ] },
  { title: 'How it was applied', fields: [
    { key: 'platform', label: 'Found on' }, { key: 'application_method', label: 'Applied via' },
    { key: 'application_id', label: 'Application ID' }, { key: 'source', label: 'Source' },
    { key: 'match_score', label: 'Match score', type: 'number', min: 0, max: 100 },
    { key: 'cv_used_url', label: 'CV used' }, { key: 'email_thread_url', label: 'Email thread' },
    { key: 'interview_link', label: 'Interview link' },
    { key: 'required_documents', label: 'Documents required', type: 'textarea' },
    { key: 'requirements', label: 'Requirements', type: 'textarea' },
    { key: 'eligibility_notes', label: 'Eligibility notes', type: 'textarea' },
    { key: 'notes', label: 'Notes', type: 'textarea' },
  ] },
  { title: 'Contacts', fields: [
    { key: 'contact_person', label: 'Contact person' }, { key: 'contact_email', label: 'Contact email' },
    { key: 'contact_phone', label: 'Contact phone' }, { key: 'referral_name', label: 'Referral' },
  ] },
]

const OVERVIEW_GROUPS = [
  { title: 'Key facts', fields: [
    { key: 'submission_deadline', label: 'Deadline' }, { key: 'submitted_date', label: 'Submitted on' },
    { key: 'degree_level', label: 'Degree' }, { key: 'country', label: 'Country' },
    { key: 'scholarship_type', label: 'Funding' }, { key: 'application_method', label: 'Applied via' },
    { key: 'platform', label: 'Found on' }, { key: 'interview_at', label: 'Interview' },
  ] },
  { title: 'Notes', fields: [{ key: 'notes', label: 'Notes', wide: true }, { key: 'required_documents', label: 'Documents required', wide: true }] },
]
const overviewHidden = computed(() => Object.keys(s.value || {}).filter((k) => !OVERVIEW_GROUPS.some((g) => g.fields.some((f) => f.key === k))))

const ALL_GROUPS = [
  ...EDIT_GROUPS.map((g) => ({ title: g.title, fields: g.fields.map(({ key, label }) => ({ key, label })) })),
  { title: 'Record', fields: [{ key: 'created_at', label: 'Created' }, { key: 'updated_at', label: 'Last updated' }] },
]

const portalUrl = computed(() => s.value?.application_portal_url || s.value?.program_url || null)
const label = (v) => (v ? String(v).replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) : '')
const fmtDate = (v) => (v ? new Date(`${String(v).slice(0, 10)}T00:00:00`).toLocaleDateString([], { dateStyle: 'medium' }) : '')
const statusSeverity = (st) => ({ submitted: 'info', under_review: 'warn', interview: 'success', accepted: 'success', rejected: 'danger', in_progress: 'warn' }[st] || 'secondary')

const deadlineInfo = computed(() => {
  const d = s.value?.submission_deadline
  if (!d) return null
  const days = Math.ceil((new Date(`${d}T23:59:59`) - new Date()) / 86400000)
  if (days < 0) return { text: `Deadline passed ${fmtDate(d)}`, severity: 'secondary' }
  return { text: `${days} day${days === 1 ? '' : 's'} to deadline`, severity: days <= 14 ? 'danger' : days <= 30 ? 'warn' : 'info' }
})

const load = async () => {
  loading.value = true
  try {
    const { data } = await scholarshipsAPI.getScholarshipApplication(route.params.scholarshipId)
    s.value = data
    if (route.query.edit) startEdit()
  } catch {
    toast.add({ severity: 'error', summary: 'Error', detail: 'Could not load this scholarship application', life: 4000 })
    router.push({ name: 'scholarships' })
  } finally {
    loading.value = false
  }
}

const DATE_KEYS = new Set(EDIT_GROUPS.flatMap((g) => g.fields).filter((f) => f.type === 'date' || f.type === 'datetime').map((f) => f.key))

const startEdit = () => {
  const f = {}
  for (const field of EDIT_GROUPS.flatMap((g) => g.fields)) {
    const v = s.value[field.key]
    f[field.key] = DATE_KEYS.has(field.key) && v ? new Date(field.type === 'date' ? `${v}T00:00:00` : v) : v
  }
  form.value = f
  editing.value = true
}
const cancelEdit = () => { editing.value = false; if (route.query.edit) router.replace({ query: {} }) }

const saveEdit = async () => {
  saving.value = true
  try {
    // Send only what changed; the axios interceptor normalises dates
    const changed = {}
    for (const [k, v] of Object.entries(form.value)) {
      const before = s.value[k]
      const norm = v instanceof Date ? v.toISOString() : v
      if (String(norm ?? '') !== String(before ?? '')) changed[k] = v === '' ? null : v
    }
    if (Object.keys(changed).length) {
      const { data } = await scholarshipsAPI.updateScholarshipApplication(s.value.id, changed)
      s.value = data
    }
    editing.value = false
    if (route.query.edit) router.replace({ query: {} })
    toast.add({ severity: 'success', summary: 'Saved', detail: 'Scholarship updated', life: 2000 })
  } catch (e) {
    toast.add({ severity: 'error', summary: 'Error', detail: e.response?.data?.detail?.[0]?.msg || e.response?.data?.detail || 'Could not save', life: 5000 })
  } finally {
    saving.value = false
  }
}

const saveLog = async (text) => {
  const { data } = await scholarshipsAPI.updateScholarshipApplication(s.value.id, { application_log: text })
  s.value = data
}

const remove = () => {
  confirm.require({
    message: 'Delete this scholarship application? This cannot be undone.',
    header: 'Confirm delete',
    icon: 'pi pi-exclamation-triangle',
    accept: async () => {
      await scholarshipsAPI.deleteScholarshipApplication(s.value.id)
      toast.add({ severity: 'success', summary: 'Deleted', life: 2000 })
      router.push({ name: 'scholarships' })
    },
  })
}

onMounted(load)
</script>
