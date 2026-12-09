<template>
  <div class="rounded-md bg-white shadow-sm px-2 pb-0.5 border border-gray-50 mb-2">
    <h1 class="text-base font-semibold text-primary-500 capitalize">Opportunities</h1>
    <p class="text-sm font-extralight leading-tight">List view of opportunities</p>
  </div>

  <div class="relative overflow-x-auto shadow-sm sm:rounded-md">
    <DataTable 
      rowHover
      :rowClass="() => 'cursor-pointer'"
      @row-click="onRowClick"
      
      :value="opportunities" 
      ref="dt" 
      removableSort 
      size="normal" 
      v-model:filters="filters"
      v-model:selection="selectedOpportunities"
      :globalFilterFields="['title', 'organization', 'opportunity_type', 'location']" 
      :loading="loading"
      paginator 
      :rows="rows" 
      :first="first"
      :rowsPerPageOptions="[5, 10, 20, 50]" 
      :totalRecords="totalRecords"
      paginator-template="CurrentPageReport RowsPerPageDropdown FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink"
      currentPageReportTemplate="Showing {first} to {last} of {totalRecords}"
      tableStyle="min-width: 20rem" 
      lazy
      :sortField="sortField"
      :sortOrder="sortOrder"
      :key="`opportunities-${first}-${rows}-${sortField}-${sortOrder}`"
      @page="onPageChange"
      @sort="onSort"
    >
      <template #header>
        <div class="flex justify-between items-center">
          <IconField>
            <InputIcon>
              <i class="pi pi-search !text-xs" />
            </InputIcon>
            <InputText 
              v-model="filters['global'].value" 
              placeholder="Search" 
              size="small"
              class="!text-xs" 
              showClear
            />
          </IconField>

          <div class="flex gap-2">
            <Dropdown
              v-model="dateRange"
              :options="DATE_RANGES"
              optionLabel="label"
              optionValue="value"
              size="small"
              class="w-36 !text-xs"
              @change="onDateRangeChange"
            />
            <Button
              :label="showAllColumns ? 'Show essentials' : 'Show all columns'"
              :icon="showAllColumns ? 'pi pi-eye-slash' : 'pi pi-table'"
              size="small"
              severity="secondary"
              variant="outlined"
              class="!text-xs"
              @click="toggleColumnMode"
            />
            <MultiSelect 
              v-if="showAllColumns"
              :modelValue="selectedColumns" 
              :options="tableColumns" 
              optionLabel="header" 
              size="small" 
              class="w-36 !text-xs" 
              @update:modelValue="onToggle"
              display="chip" 
              placeholder="Select Columns" 
            />
            <Button 
              icon="pi pi-file-export" 
              label="Export" 
              @click="exportCSV($event)" 
              size="small"
            />
            <Button 
              icon="pi pi-plus" 
              label="Add New" 
              @click="showAddDialog = true"
              size="small"
              class="bg-primary-500 text-white"
            />
          </div>
        </div>
      </template>

      <template #empty>
        <div class="flex flex-col items-center justify-center gap-2 py-6 text-sm">
          <span v-if="dateRange !== 'all'">Nothing logged for {{ DATE_RANGES.find(r => r.value === dateRange)?.label.toLowerCase() }}.</span>
          <span v-else>No data</span>
          <Button
            v-if="dateRange !== 'all'"
            label="Show all time"
            icon="pi pi-history"
            size="small"
            severity="secondary"
            text
            @click="dateRange = 'all'; onDateRangeChange()"
          />
        </div>
      </template>

      <Column selectionMode="multiple" headerStyle="width: 3rem"></Column>

      <Column headerStyle="width: 3rem; text-align: center" bodyStyle="text-align: center">
        <template #header>#</template>
        <template #body="slotProps">
          {{ first + slotProps.index + 1 }}
        </template>
      </Column>

      <Column 
        v-for="(col, index) of selectedColumns" 
        :field="col.field" 
        :header="col.header" 
        :key="col.field + '_' + index"
        :sortable="col.sortable !== false"
        :filter="col.filter !== false"
      >
        <template #body="slotProps" v-if="col.type === 'status'">
          <Tag 
            :value="slotProps.data[col.field] ? 'Active' : 'Inactive'" 
            :severity="slotProps.data[col.field] ? 'success' : 'secondary'"
          />
        </template>
        <template #body="slotProps" v-else-if="col.type === 'date'">
          {{ formatDate(slotProps.data[col.field]) }}
        </template>
        <template #body="slotProps" v-else-if="col.type === 'score'">
          <span
            v-if="slotProps.data[col.field] != null"
            :class="slotProps.data[col.field] >= 80 ? 'text-green-600 font-semibold' : slotProps.data[col.field] >= 60 ? 'text-amber-600' : 'text-gray-500'"
          >{{ slotProps.data[col.field] }}%</span>
        </template>
        <template #body="slotProps" v-else-if="col.type === 'bool'">
          {{ slotProps.data[col.field] ? 'Yes' : '' }}
        </template>
        <template #body="slotProps" v-else-if="col.type === 'link'">
          <a v-if="slotProps.data[col.field]" :href="slotProps.data[col.field]" target="_blank" rel="noopener" class="text-primary-500 hover:underline" @click.stop>Open</a>
        </template>
        <template #body="slotProps" v-else-if="col.field === 'pipeline_status'">
          <Tag v-if="slotProps.data[col.field]" :value="slotProps.data[col.field]" :severity="{ applied: 'success', saved: 'info', dismissed: 'secondary', new: 'warn' }[slotProps.data[col.field]] || 'secondary'" />
        </template>
      </Column>

      <Column headerStyle="width: 8rem; text-align: center" bodyStyle="text-align: center; overflow: visible">
        <template #header>Actions</template>
        <template #body="slotProps">
          <div class="flex gap-2 justify-center items-center">
            <Button 
              type="button" 
              icon="pi pi-external-link" 
              :disabled="!(slotProps.data.application_url || slotProps.data.url)"
              @click="openLink(slotProps.data)" 
              severity="secondary" 
              variant="text" 
              size="small"
              v-tooltip.top="'Open link'"
              class="text-primary-500 hover:bg-primary-100"
            />
            <Button 
              type="button" 
              icon="pi pi-bookmark" 
              :disabled="!!slotProps.data.converted_to_id"
              @click="trackOpportunity(slotProps.data)" 
              severity="secondary" 
              variant="text" 
              size="small"
              v-tooltip.top="slotProps.data.converted_to_id ? 'Already tracked' : 'Track as application'"
              class="text-primary-500 hover:bg-primary-100"
            />
            <Button 
              type="button" 
              icon="pi pi-pencil" 
              @click="editOpportunity(slotProps.data)" 
              severity="secondary" 
              variant="text" 
              size="small"
              v-tooltip.top="'Edit'"
              class="text-primary-500 hover:bg-primary-100"
            />
            <Button 
              type="button" 
              icon="pi pi-trash" 
              @click="deleteOpportunity(slotProps.data)" 
              severity="danger" 
              variant="text" 
              size="small"
              v-tooltip.top="'Delete'"
              class="text-red-500 hover:bg-red-100"
            />
          </div>
        </template>
      </Column>
    </DataTable>
  </div>

  <Dialog v-model:visible="showAddDialog" :style="{width: '450px'}" header="Opportunity Details" :modal="true" class="p-fluid">
    <div class="field" v-for="field in formFields" :key="field.key">
      <label :for="field.key">{{ field.label }}</label>
      <InputText v-if="field.type === 'text'" :id="field.key" v-model.trim="opportunity[field.key]" required="true" autofocus :class="{'p-invalid': submitted && !opportunity[field.key]}" />
      <Dropdown v-else-if="field.type === 'dropdown'" :id="field.key" v-model="opportunity[field.key]" :options="field.options" optionLabel="name" placeholder="Select" :class="{'p-invalid': submitted && !opportunity[field.key]}" />
      <Calendar v-else-if="field.type === 'date'" :id="field.key" v-model="opportunity[field.key]" dateFormat="yy-mm-dd" :class="{'p-invalid': submitted && !opportunity[field.key]}" />
      <Textarea v-else-if="field.type === 'textarea'" :id="field.key" v-model="opportunity[field.key]" rows="3" cols="20" />
      <small class="p-error" v-if="submitted && !opportunity[field.key]">{{field.label}} is required.</small>
    </div>
    <template #footer>
      <Button label="Cancel" icon="pi pi-times" class="p-button-text" @click="hideDialog"/>
      <Button label="Save" icon="pi pi-check" class="p-button-text" @click="saveOpportunity" />
    </template>
  </Dialog>

  <RecordDrawer v-model:visible="detailVisible" :record="detailRecord" :title="detailRecord?.title || 'Opportunity'" :subtitle="[detailRecord?.organization, detailRecord?.location].filter(Boolean).join(' · ')" :groups="DETAIL_GROUPS" :hide="['file_url', 'cloudinary_public_id']">
    <template #actions="{ record }">
        <Button label="Open posting" icon="pi pi-external-link" size="small" @click="openLink(record)" />
        <Button label="Track" icon="pi pi-plus-circle" size="small" severity="secondary" @click="trackOpportunity(record); detailVisible = false" />
        <Button label="Edit" icon="pi pi-pencil" size="small" severity="secondary" @click="editOpportunity(record); detailVisible = false" />
    </template>
  </RecordDrawer>

  <ConfirmDialog></ConfirmDialog>
  <Toast />
</template>

<script setup>
import { ref, computed, onMounted, watch, nextTick } from 'vue'
import { useToast } from 'primevue/usetoast'
import { useRoute, useRouter } from 'vue-router'
import { FilterMatchMode } from '@primevue/core/api'
import DataTable from 'primevue/datatable'
import Column from 'primevue/column'
import { MultiSelect, Button, IconField, InputIcon, InputText, Tag, Dialog, Dropdown, Calendar, Textarea, ConfirmDialog, Toast } from 'primevue'
import Tooltip from 'primevue/tooltip'
import RecordDrawer from '@/components/details/RecordDrawer.vue'
import { useConfirm } from 'primevue/useconfirm'
import { opportunitiesAPI } from '@/api/opportunities'

const toast = useToast()
const confirm = useConfirm()
const router = useRouter()

// Row click opens a side panel with every field (ignores clicks on buttons, links and checkboxes)
const detailVisible = ref(false)
const detailRecord = ref(null)
const DETAIL_GROUPS = [
  { title: 'Overview', fields: ['opportunity_type', 'pipeline_status', 'match_score', 'match_reason', 'organization', 'location', 'country', 'is_remote', 'deadline', 'posted_date', 'platform', 'source'] },
  { title: 'Links', fields: ['url', 'application_url', 'source_url', 'company_website'] },
  { title: 'Details', fields: ['description', 'requirements', 'salary_range', 'degree_level', 'field_of_study', 'funding_type', 'funding_amount', 'tags', 'notes'] },
  { title: 'Record', fields: ['created_at', 'updated_at'] },
]
const onRowClick = (event) => {
  if (event.originalEvent?.target?.closest('button, a, input, label, .p-checkbox')) return
  detailRecord.value = event.data
  detailVisible.value = true
}
const route = useRoute()

const opportunities = ref([])
const selectedOpportunities = ref([])
const loading = ref(false)
const totalRecords = ref(0)
const dt = ref()
const showAddDialog = ref(false)
const submitted = ref(false)
const editingItem = ref(null)
const first = ref(0)
const rows = ref(10)
const sortField = ref('created_at')
const sortOrder = ref(-1)

const opportunity = ref({
  title: '',
  organization: '',
  opportunity_type: '',
  location: '',
  deadline: null,
  is_active: true,
  description: ''
})

const formFields = ref([
  { key: 'title', label: 'Title', type: 'text', required: true },
  { key: 'organization', label: 'Organization', type: 'text', required: true },
  { 
    key: 'opportunity_type', 
    label: 'Type', 
    type: 'dropdown', 
    required: true,
    options: [
      { name: 'Job', value: 'job' },
      { name: 'Scholarship', value: 'scholarship' },
      { name: 'Internship', value: 'internship' },
      { name: 'Fellowship', value: 'fellowship' },
      { name: 'Grant', value: 'grant' }
    ]
  },
  { key: 'url', label: 'Link', type: 'text', required: false },
  { key: 'location', label: 'Location', type: 'text', required: false },
  {
    key: 'platform',
    label: 'Found on',
    type: 'dropdown',
    required: false,
    options: [
      { name: 'LinkedIn', value: 'linkedin' },
      { name: 'X', value: 'x' },
      { name: 'Website', value: 'web' },
      { name: 'Email', value: 'email' },
      { name: 'Referral', value: 'referral' }
    ]
  },
  { key: 'deadline', label: 'Deadline', type: 'date', required: false },
  { key: 'description', label: 'Description', type: 'textarea', required: false }
])

const filters = ref({
  global: { value: null, matchMode: FilterMatchMode.CONTAINS }
})

const tableColumns = ref([
  { field: 'title', header: 'Title', sortable: true, filter: true },
  { field: 'organization', header: 'Organization', sortable: true, filter: true },
  { field: 'opportunity_type', header: 'Type', sortable: true, filter: true },
  { field: 'location', header: 'Location', sortable: true, filter: true },
  { field: 'deadline', header: 'Deadline', type: 'date', sortable: true },
  { field: 'is_active', header: 'Status', type: 'status', sortable: true, filter: true },
  { field: 'platform', header: 'Source', sortable: true, filter: true },
  { field: 'is_remote', header: 'Remote', type: 'bool', sortable: true },
  { field: 'match_score', header: 'Match', type: 'score', sortable: true },
  { field: 'pipeline_status', header: 'Pipeline', sortable: true, filter: true },
  { field: 'url', header: 'Link', type: 'link', sortable: false, filter: false },
  { field: 'posted_date', header: 'Posted', type: 'date', sortable: true },
  { field: 'salary_range', header: 'Salary', sortable: false },
  { field: 'country', header: 'Country', sortable: true, filter: true },
  { field: 'match_reason', header: 'Why it matches', sortable: false },
  { field: 'created_at', header: 'Added', type: 'date', sortable: true }
])

const selectedColumns = ref([])

const onToggle = (val) => {
  selectedColumns.value = val
}



// Date filter (defaults to today) and essentials / all columns toggle, as on Jobs
const DATE_RANGES = [
  { label: 'Today', value: 'today' },
  { label: 'Yesterday', value: 'yesterday' },
  { label: 'Last 7 days', value: '7d' },
  { label: 'Last 30 days', value: '30d' },
  { label: 'All time', value: 'all' }
]
const dateRange = ref(sessionStorage.getItem('opportunities:dateRange') || 'today')
const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const dateRangeParams = (range) => {
  const today = new Date()
  const daysAgo = (n) => { const d = new Date(today); d.setDate(d.getDate() - n); return isoDay(d) }
  switch (range) {
    case 'today': return { date_from: isoDay(today), date_to: isoDay(today) }
    case 'yesterday': return { date_from: daysAgo(1), date_to: daysAgo(1) }
    case '7d': return { date_from: daysAgo(6) }
    case '30d': return { date_from: daysAgo(29) }
    default: return {}
  }
}
const onDateRangeChange = () => {
  sessionStorage.setItem('opportunities:dateRange', dateRange.value)
  first.value = 0
  fetchOpportunities({ page: 1, limit: rows.value })
}

const ESSENTIAL_FIELDS = ['title', 'organization', 'pipeline_status', 'match_score', 'deadline', 'url']
const showAllColumns = ref(localStorage.getItem('opportunities:showAllColumns') === '1')
const applyColumnMode = () => {
  selectedColumns.value = showAllColumns.value
    ? [...tableColumns.value]
    : tableColumns.value.filter((c) => ESSENTIAL_FIELDS.includes(c.field))
}
const toggleColumnMode = () => {
  showAllColumns.value = !showAllColumns.value
  localStorage.setItem('opportunities:showAllColumns', showAllColumns.value ? '1' : '0')
  applyColumnMode()
}

const fetchOpportunities = async (params = {}) => {
  try {
    loading.value = true
    const currentPage = params.page !== undefined ? params.page : Math.floor(first.value / rows.value) + 1
    
    const queryParams = {
      page: currentPage,
      limit: params.limit !== undefined ? params.limit : rows.value,
      sort_by: params.sort_by || sortField.value,
      sort_order: params.sort_order || (sortOrder.value === 1 ? 'asc' : 'desc')
    }
    
    if (filters.value.global?.value) {
      queryParams.search = filters.value.global.value
    }
    Object.assign(queryParams, dateRangeParams(dateRange.value))
    
    const response = await opportunitiesAPI.getOpportunities(queryParams)
    
    if (response && response.data) {
      const items = response.data.items || []
      opportunities.value = items.length > 0 ? JSON.parse(JSON.stringify(items)) : []
      totalRecords.value = response.data.total || 0
    } else {
      opportunities.value = []
      totalRecords.value = 0
    }
  } catch (error) {
    toast.add({
      severity: 'error',
      summary: 'Error',
      detail: 'Failed to fetch opportunities',
      life: 3000
    })
  } finally {
    loading.value = false
  }
}

const onPageChange = async (event) => {
  first.value = event.first
  rows.value = event.rows
  const page = Math.floor(event.first / event.rows) + 1
  await fetchOpportunities({
    page: page,
    limit: event.rows
  })
}

const onSort = async (event) => {
  sortField.value = event.sortField
  sortOrder.value = event.sortOrder
  first.value = 0
  await fetchOpportunities({
    page: 1,
    limit: rows.value,
    sort_by: event.sortField,
    sort_order: event.sortOrder === 1 ? 'asc' : 'desc'
  })
}

const saveOpportunity = async () => {
  submitted.value = true
  if (!opportunity.value.title || !opportunity.value.organization) {
    return
  }

  // Send dates as YYYY-MM-DD; a Date object would serialise with a time and timezone
  const payload = { ...opportunity.value }
  if (payload.deadline instanceof Date) {
    const d = payload.deadline
    payload.deadline = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }
  for (const key of Object.keys(payload)) {
    if (payload[key] === '') payload[key] = null
  }

  try {
    if (editingItem.value) {
      await opportunitiesAPI.updateOpportunity(editingItem.value.id, payload)
      toast.add({ severity: 'success', summary: 'Success', detail: 'Opportunity updated', life: 3000 })
    } else {
      await opportunitiesAPI.createOpportunity(payload)
      toast.add({ severity: 'success', summary: 'Success', detail: 'Opportunity created', life: 3000 })
    }
    hideDialog()
    await fetchOpportunities({ page: 1, limit: rows.value })
  } catch (error) {
    toast.add({ severity: 'error', summary: 'Error', detail: 'Failed to save opportunity', life: 5000 })
  }
}

const openLink = (item) => {
  const link = item.application_url || item.url
  if (link) window.open(link, '_blank', 'noopener')
}

const editOpportunity = (item) => {
  editingItem.value = item
  opportunity.value = {
    title: item.title,
    organization: item.organization,
    opportunity_type: item.opportunity_type,
    url: item.url,
    location: item.location,
    platform: item.platform,
    deadline: item.deadline ? new Date(item.deadline + 'T00:00:00') : null,
    is_active: item.is_active,
    description: item.description
  }
  showAddDialog.value = true
}

const trackOpportunity = async (item) => {
  try {
    const { data } = await opportunitiesAPI.convertOpportunity(item.id)
    toast.add({
      severity: 'success',
      summary: 'Tracked',
      detail: data.type === 'scholarship' ? 'Added to Scholarships' : 'Added to Job Applications',
      life: 3000
    })
    await fetchOpportunities({ page: 1, limit: rows.value })
  } catch (error) {
    toast.add({ severity: 'error', summary: 'Error', detail: error.response?.data?.detail || 'Could not track this opportunity', life: 5000 })
  }
}

const deleteOpportunity = async (opportunityItem) => {
  confirm.require({
    message: 'Are you sure you want to delete this opportunity?',
    header: 'Confirm Delete',
    icon: 'pi pi-exclamation-triangle',
    accept: async () => {
      try {
        await opportunitiesAPI.deleteOpportunity(opportunityItem.id)
        await fetchOpportunities({ page: 1, limit: rows.value })
        toast.add({ severity: 'success', summary: 'Success', detail: 'Opportunity deleted', life: 3000 })
      } catch (error) {
        toast.add({ severity: 'error', summary: 'Error', detail: 'Failed to delete opportunity', life: 5000 })
      }
    }
  })
}

const hideDialog = () => {
  showAddDialog.value = false
  submitted.value = false
  editingItem.value = null
  opportunity.value = {
    title: '',
    organization: '',
    opportunity_type: '',
    location: '',
    deadline: null,
    is_active: true,
    description: ''
  }
}

const exportCSV = () => {
  dt.value.exportCSV()
}

const formatDate = (dateString) => {
  if (!dateString) return '-'
  return new Date(dateString).toLocaleDateString()
}


watch(() => filters.value.global?.value, (newVal) => {
  if (newVal !== null) {
    first.value = 0
    fetchOpportunities({ page: 1, limit: rows.value })
  }
}, { debounce: 300 })

onMounted(() => {
  applyColumnMode()
  fetchOpportunities({ page: 1, limit: rows.value })
})
</script>

