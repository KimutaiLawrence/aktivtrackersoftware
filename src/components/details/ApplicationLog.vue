<template>
  <div>
    <div class="flex items-center justify-between mb-3">
      <div>
        <h4 class="text-sm font-semibold text-gray-900">Application log</h4>
        <p class="text-xs text-gray-500">What was done for this application, how it was submitted, and by whom</p>
      </div>
      <Button
        :label="editing ? 'Cancel' : 'Edit log'"
        :icon="editing ? 'pi pi-times' : 'pi pi-pencil'"
        size="small"
        severity="secondary"
        variant="text"
        @click="toggleEdit"
      />
    </div>

    <div v-if="editing" class="flex flex-col gap-2">
      <Textarea v-model="draft" rows="14" class="w-full !text-sm font-mono" />
      <div class="flex gap-2">
        <Button label="Save log" icon="pi pi-save" size="small" :loading="saving" @click="save(draft)" />
      </div>
    </div>

    <template v-else>
      <ol v-if="entries.length" class="space-y-3 mb-4">
        <li v-for="(e, i) in entries" :key="i" class="border-l-2 border-primary-500 pl-3">
          <p v-if="e.when" class="text-xs text-gray-500">{{ e.when }}</p>
          <p class="text-sm text-gray-900 whitespace-pre-wrap break-words">{{ e.text }}</p>
        </li>
      </ol>
      <p v-else class="text-sm text-gray-500 mb-4">No log yet. Add the first step below.</p>

      <div class="flex gap-2 items-start">
        <Textarea
          v-model="newEntry"
          rows="2"
          autoResize
          class="w-full !text-sm"
          placeholder="e.g. Created account on the portal, filled the form, uploaded CV and transcripts"
          @keydown.meta.enter="addEntry"
          @keydown.ctrl.enter="addEntry"
        />
        <Button icon="pi pi-plus" label="Add" size="small" :disabled="!newEntry.trim()" :loading="saving" @click="addEntry" />
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { Button, Textarea } from 'primevue'
import { useToast } from 'primevue/usetoast'

/**
 * Entries are stored as plain text, one per paragraph:
 *   [2026-12-07 20:41] Created account on mastergeotech.uji.es
 * Lines without a timestamp are shown as they are.
 */
const props = defineProps({
  modelValue: { type: String, default: '' },
  // async (newLogText) => void; persists the log
  onSave: { type: Function, required: true },
})
const emit = defineEmits(['update:modelValue'])
const toast = useToast()

const editing = ref(false)
const draft = ref('')
const newEntry = ref('')
const saving = ref(false)

watch(() => props.modelValue, (v) => { if (!editing.value) draft.value = v || '' }, { immediate: true })

const entries = computed(() =>
  (props.modelValue || '')
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const m = block.match(/^\[([^\]]+)\]\s*([\s\S]*)$/)
      return m ? { when: m[1], text: m[2] } : { when: null, text: block }
    })
)

const stamp = () => {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const save = async (text) => {
  saving.value = true
  try {
    await props.onSave(text)
    emit('update:modelValue', text)
    editing.value = false
    toast.add({ severity: 'success', summary: 'Saved', detail: 'Application log updated', life: 2000 })
  } catch (e) {
    toast.add({ severity: 'error', summary: 'Error', detail: e.response?.data?.detail || 'Could not save the log', life: 4000 })
  } finally {
    saving.value = false
  }
}

const addEntry = async () => {
  const text = newEntry.value.trim()
  if (!text) return
  const next = [props.modelValue?.trim(), `[${stamp()}] ${text}`].filter(Boolean).join('\n\n')
  await save(next)
  newEntry.value = ''
}

const toggleEdit = () => {
  editing.value = !editing.value
  draft.value = props.modelValue || ''
}
</script>
