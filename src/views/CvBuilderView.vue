<template>
  <div class="rounded-md bg-white shadow-sm px-2 pb-0.5 border border-gray-50 mb-2">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-base font-semibold text-primary-500">CV Builder</h1>
        <p class="text-sm font-extralight leading-tight">Tailor your CV to a job in seconds, in the Europass layout</p>
      </div>
      <div class="flex gap-2">
        <Button
          :label="tab === 'tailor' ? 'My profile' : 'Tailor a CV'"
          :icon="tab === 'tailor' ? 'pi pi-user-edit' : 'pi pi-sparkles'"
          size="small"
          severity="secondary"
          variant="outlined"
          @click="tab = tab === 'tailor' ? 'profile' : 'tailor'"
        />
        <Button
          label="Advanced editor"
          icon="pi pi-external-link"
          size="small"
          severity="secondary"
          variant="text"
          v-tooltip.bottom="'Open RevampYourCV for full editing'"
          @click="openRevamp"
        />
      </div>
    </div>
  </div>

  <!-- Tailor -->
  <div v-if="tab === 'tailor'" class="grid grid-cols-1 lg:grid-cols-5 gap-3">
    <div class="lg:col-span-2 bg-white rounded-md shadow-sm p-4 flex flex-col gap-3">
      <div v-if="!profileSaved" class="text-xs bg-amber-50 border border-amber-200 text-amber-800 rounded p-2">
        Add your CV details under <b>My profile</b> first. Tailoring reorders and focuses that content for each job.
      </div>

      <div>
        <label class="text-xs font-medium text-gray-600">From a tracked job (optional)</label>
        <Dropdown
          v-model="form.job_application_id"
          :options="jobs"
          optionLabel="label"
          optionValue="id"
          placeholder="Pick a job application"
          filter
          showClear
          class="w-full !text-sm"
          @change="onJobPicked"
        />
      </div>
      <div class="grid grid-cols-2 gap-2">
        <div>
          <label class="text-xs font-medium text-gray-600">Job title</label>
          <InputText v-model="form.job_title" class="w-full !text-sm" placeholder="e.g. GIS Developer" />
        </div>
        <div>
          <label class="text-xs font-medium text-gray-600">Company</label>
          <InputText v-model="form.company" class="w-full !text-sm" placeholder="e.g. Acme Geo" />
        </div>
      </div>
      <div>
        <label class="text-xs font-medium text-gray-600">Job description</label>
        <Textarea v-model="form.job_description" rows="12" class="w-full !text-sm" placeholder="Paste the job description here" />
      </div>
      <details class="text-sm">
        <summary class="cursor-pointer text-gray-600 text-xs">Customise headline / About me for this job</summary>
        <div class="flex flex-col gap-2 mt-2">
          <InputText v-model="form.headline" class="w-full !text-sm" placeholder="Headline (optional)" />
          <Textarea v-model="form.summary" rows="5" class="w-full !text-sm" placeholder="About me for this job (optional)" />
        </div>
      </details>
      <div class="flex gap-2">
        <Button label="Generate CV" icon="pi pi-sparkles" :loading="generating" size="small" @click="generate" />
        <Button label="Download PDF" icon="pi pi-download" :disabled="!html" size="small" severity="secondary" @click="downloadPdf" />
      </div>
      <div v-if="keywords.length" class="flex flex-wrap gap-1">
        <span class="text-xs text-gray-500 mr-1">Matched:</span>
        <Tag v-for="k in keywords" :key="k" :value="k" severity="success" class="!text-xs" />
      </div>
    </div>

    <div class="lg:col-span-3 bg-white rounded-md shadow-sm p-2 min-h-[70vh]">
      <div v-if="!html" class="h-full flex flex-col items-center justify-center text-gray-400 gap-2 py-24">
        <i class="pi pi-file text-4xl"></i>
        <p class="text-sm">Your tailored CV preview appears here</p>
      </div>
      <iframe v-else ref="previewFrame" :srcdoc="html" class="w-full h-[78vh] border-0" title="CV preview"></iframe>
    </div>
  </div>

  <!-- Profile -->
  <div v-else class="bg-white rounded-md shadow-sm p-4 flex flex-col gap-3">
    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
      <div>
        <label class="text-xs font-medium text-gray-600">Full name</label>
        <InputText v-model="profile.name" class="w-full !text-sm" />
      </div>
      <div>
        <label class="text-xs font-medium text-gray-600">Email shown on CV</label>
        <InputText v-model="profile.email" class="w-full !text-sm" />
      </div>
      <div class="md:col-span-2">
        <label class="text-xs font-medium text-gray-600">Headline</label>
        <InputText v-model="profile.headline" class="w-full !text-sm" />
      </div>
      <div class="md:col-span-2">
        <label class="text-xs font-medium text-gray-600">About me</label>
        <Textarea v-model="profile.summary" rows="5" class="w-full !text-sm" />
      </div>
    </div>
    <details>
      <summary class="cursor-pointer text-sm text-gray-700">Experience, education, skills and everything else (JSON)</summary>
      <p class="text-xs text-gray-500 mt-1">Edit the full profile. Experience items take title, org, start, end, place and bullets.</p>
      <Textarea v-model="profileJson" rows="22" class="w-full !text-xs font-mono mt-1" />
    </details>
    <div class="flex gap-2">
      <Button label="Save profile" icon="pi pi-save" :loading="saving" size="small" @click="saveProfile" />
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useToast } from 'primevue/usetoast'
import { Button, Dropdown, InputText, Textarea, Tag } from 'primevue'
import { cvAPI } from '@/api/cv'
import { jobsAPI } from '@/api/jobs'
import { integrationsAPI } from '@/api/integrations'

const route = useRoute()
const toast = useToast()

const tab = ref('tailor')
const jobs = ref([])
const profile = ref({})
const profileJson = ref('')
const profileSaved = ref(false)
const saving = ref(false)
const generating = ref(false)
const html = ref('')
const filename = ref('CV.pdf')
const keywords = ref([])
const previewFrame = ref(null)
const form = reactive({ job_application_id: null, job_title: '', company: '', job_description: '', headline: '', summary: '' })

// Keep the simple fields and the JSON editor in step
watch(profile, (p) => { profileJson.value = JSON.stringify({ ...p, photo: p.photo ? '[kept]' : '' }, null, 2) }, { deep: true })

const loadProfile = async () => {
  const { data } = await cvAPI.getProfile()
  profile.value = data.profile || {}
  profileSaved.value = data.saved
}

const loadJobs = async () => {
  const { data } = await jobsAPI.getJobApplications({ limit: 200, sort_by: 'created_at', sort_order: 'desc' })
  jobs.value = (data.items || []).map((j) => ({ ...j, label: `${j.job_title} · ${j.company_name}` }))
}

const onJobPicked = () => {
  const job = jobs.value.find((j) => j.id === form.job_application_id)
  if (job) {
    form.job_title = job.job_title
    form.company = job.company_name
    form.job_description = job.job_description || form.job_description
  }
}

const generate = async () => {
  if (!form.job_description && !form.job_application_id) {
    toast.add({ severity: 'warn', summary: 'Job details needed', detail: 'Paste a job description or pick a tracked job', life: 3500 })
    return
  }
  generating.value = true
  try {
    const payload = Object.fromEntries(Object.entries(form).filter(([, v]) => v))
    const { data } = await cvAPI.tailor(payload)
    html.value = data.html
    filename.value = data.filename
    keywords.value = data.matched_keywords || []
  } catch (e) {
    toast.add({ severity: 'error', summary: 'Could not generate', detail: e.response?.data?.detail || 'Try again', life: 5000 })
  } finally {
    generating.value = false
  }
}

// Print the preview frame; the browser's "Save as PDF" uses the document title as file name
const downloadPdf = () => {
  const frame = previewFrame.value
  if (!frame?.contentWindow) return
  frame.contentDocument.title = filename.value.replace(/\.pdf$/, '')
  frame.contentWindow.focus()
  frame.contentWindow.print()
}

const saveProfile = async () => {
  saving.value = true
  try {
    let full = profile.value
    try {
      const edited = JSON.parse(profileJson.value)
      full = { ...edited, photo: profile.value.photo || '' }
      // Simple fields win over the JSON copy
      for (const k of ['name', 'email', 'headline', 'summary']) full[k] = profile.value[k]
    } catch {
      toast.add({ severity: 'error', summary: 'Invalid JSON', detail: 'Fix the profile JSON before saving', life: 4000 })
      return
    }
    await cvAPI.saveProfile(full)
    profile.value = full
    profileSaved.value = true
    toast.add({ severity: 'success', summary: 'Saved', detail: 'CV profile saved', life: 2500 })
  } catch (e) {
    toast.add({ severity: 'error', summary: 'Error', detail: e.response?.data?.detail || 'Could not save', life: 4000 })
  } finally {
    saving.value = false
  }
}

const openRevamp = async () => {
  try {
    const { data } = await integrationsAPI.revampYourCvHandoff(form.job_application_id || null)
    window.open(data.url, '_blank', 'noopener')
  } catch {
    toast.add({ severity: 'error', summary: 'Error', detail: 'Could not open RevampYourCV', life: 4000 })
  }
}

onMounted(async () => {
  await Promise.all([loadProfile(), loadJobs()])
  if (route.query.job) {
    form.job_application_id = route.query.job
    onJobPicked()
  }
})
</script>
