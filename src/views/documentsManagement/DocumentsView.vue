<template>
  <div class="rounded-md bg-white shadow-sm px-2 pb-0.5 border border-gray-50 mb-2">
    <h1 class="text-base font-semibold text-primary-500 capitalize">Documents</h1>
    <p class="text-sm font-extralight leading-tight">List view of documents</p>
  </div>

  <div class="relative overflow-x-auto shadow-sm sm:rounded-md">
    <DataTable 
      rowHover
      :rowClass="() => 'cursor-pointer'"
      @row-click="onRowClick"
      
      :value="documents" 
      ref="dt" 
      removableSort 
      size="normal" 
      v-model:filters="filters"
      v-model:selection="selectedDocuments"
      :globalFilterFields="['document_name', 'document_type', 'application_type']" 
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
      :key="`documents-${first}-${rows}-${sortField}-${sortOrder}`"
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
        <template #body="slotProps" v-if="col.type === 'date'">
          {{ formatDate(slotProps.data[col.field]) }}
        </template>
        <template #body="slotProps" v-else-if="col.field === 'file_size'">
          {{ formatFileSize(slotProps.data[col.field]) }}
        </template>
        <template #body="slotProps" v-else-if="col.type === 'link'">
          <a v-if="slotProps.data[col.field]" :href="slotProps.data[col.field]" target="_blank" rel="noopener" class="text-primary-500 hover:underline" @click.stop>Open</a>
        </template>
        <template #body="slotProps" v-else-if="col.type === 'bool'">
          {{ slotProps.data[col.field] ? 'Yes' : '' }}
        </template>
      </Column>

      <Column headerStyle="width: 8rem; text-align: center" bodyStyle="text-align: center; overflow: visible">
        <template #header>Actions</template>
        <template #body="slotProps">
          <div class="flex gap-2 justify-center items-center">
            <Button 
              type="button" 
              icon="pi pi-eye" 
              @click="openDocument(slotProps.data)" 
              severity="secondary" 
              variant="text" 
              size="small"
              v-tooltip.top="'View'"
              class="text-primary-500 hover:bg-primary-100"
            />
            <Button 
              type="button" 
              icon="pi pi-pencil" 
              @click="router.push({ name: 'edit-document', params: { documentId: slotProps.data.id } })" 
              severity="secondary" 
              variant="text" 
              size="small"
              v-tooltip.top="'Edit'"
              class="text-primary-500 hover:bg-primary-100"
            />
            <Button 
              type="button" 
              icon="pi pi-trash" 
              @click="deleteDocument(slotProps.data)" 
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

  <Dialog v-model:visible="showAddDialog" :style="{width: '450px'}" header="Document Details" :modal="true" class="p-fluid">
    <div class="field">
      <label for="document_name">Document Name</label>
      <InputText id="document_name" v-model.trim="document.document_name" required="true" autofocus :class="{'p-invalid': submitted && !document.document_name}" />
      <small class="p-error" v-if="submitted && !document.document_name">Document name is required.</small>
    </div>
    <div class="field">
      <label for="document_type">Document Type</label>
      <Dropdown id="document_type" v-model="document.document_type" :options="documentTypeOptions" optionLabel="name" placeholder="Select" :class="{'p-invalid': submitted && !document.document_type}" />
      <small class="p-error" v-if="submitted && !document.document_type">Document type is required.</small>
    </div>
    <div class="field">
      <label for="file">Upload File</label>
      <input type="file" id="file" @change="handleFileChange" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" />
      <small v-if="selectedFile">Selected: {{ selectedFile.name }}</small>
    </div>
    <template #footer>
      <Button label="Cancel" icon="pi pi-times" class="p-button-text" @click="hideDialog"/>
      <Button label="Save" icon="pi pi-check" class="p-button-text" @click="saveDocument" />
    </template>
  </Dialog>

  <RecordDrawer v-model:visible="detailVisible" :record="detailRecord" :title="detailRecord?.title || detailRecord?.document_name || 'Document'" :subtitle="detailRecord?.document_type || ''" :groups="DETAIL_GROUPS" :hide="['file_url', 'cloudinary_public_id']">
    <template #actions="{ record }">
        <Button label="Open document" icon="pi pi-file" size="small" @click="openDocument(record)" />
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
import { MultiSelect, Button, IconField, InputIcon, InputText, Dialog, Dropdown, ConfirmDialog, Toast } from 'primevue'
import Tooltip from 'primevue/tooltip'
import RecordDrawer from '@/components/details/RecordDrawer.vue'
import { useConfirm } from 'primevue/useconfirm'
import { documentsAPI } from '@/api/documents'

const toast = useToast()
const confirm = useConfirm()
const router = useRouter()

// Row click opens a side panel with every field (ignores clicks on buttons, links and checkboxes)
const detailVisible = ref(false)
const detailRecord = ref(null)
const DETAIL_GROUPS = [
  { title: 'Document', fields: ['document_type', 'application_type', 'mime_type', 'file_size', 'tags', 'is_verified', 'description'] },
  { title: 'Linked to', fields: ['job_application_id', 'scholarship_application_id'] },
  { title: 'Record', fields: ['created_at', 'updated_at'] },
]
const onRowClick = (event) => {
  if (event.originalEvent?.target?.closest('button, a, input, label, .p-checkbox')) return
  detailRecord.value = event.data
  detailVisible.value = true
}
const route = useRoute()

const documents = ref([])
const selectedDocuments = ref([])
const loading = ref(false)
const totalRecords = ref(0)
const dt = ref()
const showAddDialog = ref(false)
const submitted = ref(false)
const editingItem = ref(null)
const selectedFile = ref(null)
const first = ref(0)
const rows = ref(10)
const sortField = ref('created_at')
const sortOrder = ref(-1)

const document = ref({
  document_name: '',
  document_type: '',
  application_type: 'none',
  description: ''
})

const documentTypeOptions = ref([
  { name: 'Resume', value: 'resume' },
  { name: 'CV', value: 'cv' },
  { name: 'Cover Letter', value: 'cover_letter' },
  { name: 'Transcript', value: 'transcript' },
  { name: 'Recommendation Letter', value: 'recommendation_letter' },
  { name: 'Portfolio', value: 'portfolio' },
  { name: 'Certificate', value: 'certificate' },
  { name: 'Other', value: 'other' }
])

const filters = ref({
  global: { value: null, matchMode: FilterMatchMode.CONTAINS }
})

// Files are private: ask the API for a short-lived signed link, then open it.
// The tab is opened first (synchronously) so popup blockers allow it.
const openDocument = async (doc) => {
  const tab = window.open('', '_blank')
  try {
    const { data } = await documentsAPI.getDownloadUrl(doc.id)
    if (tab) tab.location.href = data.url
    else window.location.href = data.url
  } catch (error) {
    if (tab) tab.close()
    toast.add({ severity: 'error', summary: 'Error', detail: 'Could not open this document', life: 4000 })
  }
}

const tableColumns = ref([
  { field: 'document_name', header: 'Document Name', sortable: true, filter: true },
  { field: 'document_type', header: 'Type', sortable: true, filter: true },
  { field: 'application_type', header: 'Application Type', sortable: true, filter: true },
  { field: 'file_format', header: 'Format', sortable: true, filter: true },
  { field: 'tags', header: 'Tags', sortable: true, filter: true },
  { field: 'file_size', header: 'Size', sortable: true },
  { field: 'created_at', header: 'Uploaded', type: 'date', sortable: true },
  { field: 'description', header: 'Description', sortable: false },
  { field: 'mime_type', header: 'File type', sortable: true },
  { field: 'is_verified', header: 'Verified', type: 'bool', sortable: true }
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
const dateRange = ref(sessionStorage.getItem('documents:dateRange') || 'today')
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
  sessionStorage.setItem('documents:dateRange', dateRange.value)
  first.value = 0
  fetchDocuments({ page: 1, limit: rows.value })
}

const ESSENTIAL_FIELDS = ['document_name', 'document_type', 'tags', 'created_at']
const showAllColumns = ref(localStorage.getItem('documents:showAllColumns') === '1')
const applyColumnMode = () => {
  selectedColumns.value = showAllColumns.value
    ? [...tableColumns.value]
    : tableColumns.value.filter((c) => ESSENTIAL_FIELDS.includes(c.field))
}
const toggleColumnMode = () => {
  showAllColumns.value = !showAllColumns.value
  localStorage.setItem('documents:showAllColumns', showAllColumns.value ? '1' : '0')
  applyColumnMode()
}

const fetchDocuments = async (params = {}) => {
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
    
    const response = await documentsAPI.getDocuments(queryParams)
    
    if (response && response.data) {
      const items = response.data.items || []
      documents.value = items.length > 0 ? JSON.parse(JSON.stringify(items)) : []
      totalRecords.value = response.data.total || 0
    } else {
      documents.value = []
      totalRecords.value = 0
    }
  } catch (error) {
    toast.add({
      severity: 'error',
      summary: 'Error',
      detail: 'Failed to fetch documents',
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
  await fetchDocuments({
    page: page,
    limit: event.rows
  })
}

const onSort = async (event) => {
  sortField.value = event.sortField
  sortOrder.value = event.sortOrder
  first.value = 0
  await fetchDocuments({
    page: 1,
    limit: rows.value,
    sort_by: event.sortField,
    sort_order: event.sortOrder === 1 ? 'asc' : 'desc'
  })
}

const handleFileChange = (event) => {
  selectedFile.value = event.target.files[0]
}

const saveDocument = async () => {
  submitted.value = true
  if (!document.value.document_name || !document.value.document_type) {
    return
  }

  if (!editingItem.value && !selectedFile.value) {
    toast.add({ severity: 'error', summary: 'Error', detail: 'Please select a file to upload', life: 3000 })
    return
  }

  try {
    if (editingItem.value) {
      await documentsAPI.updateDocument(editingItem.value.id, document.value)
      toast.add({ severity: 'success', summary: 'Success', detail: 'Document updated', life: 3000 })
    } else {
      await documentsAPI.uploadDocument(selectedFile.value, document.value)
      toast.add({ severity: 'success', summary: 'Success', detail: 'Document uploaded', life: 3000 })
    }
    hideDialog()
    await fetchDocuments({ page: 1, limit: rows.value })
  } catch (error) {
    toast.add({ severity: 'error', summary: 'Error', detail: 'Failed to save document', life: 5000 })
  }
}

const deleteDocument = async (documentItem) => {
  confirm.require({
    message: 'Are you sure you want to delete this document?',
    header: 'Confirm Delete',
    icon: 'pi pi-exclamation-triangle',
    accept: async () => {
      try {
        await documentsAPI.deleteDocument(documentItem.id)
        await fetchDocuments({ page: 1, limit: rows.value })
        toast.add({ severity: 'success', summary: 'Success', detail: 'Document deleted', life: 3000 })
      } catch (error) {
        toast.add({ severity: 'error', summary: 'Error', detail: 'Failed to delete document', life: 5000 })
      }
    }
  })
}

const hideDialog = () => {
  showAddDialog.value = false
  submitted.value = false
  editingItem.value = null
  selectedFile.value = null
  document.value = {
    document_name: '',
    document_type: '',
    application_type: 'none',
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

const formatFileSize = (bytes) => {
  if (!bytes) return '-'
  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  if (bytes === 0) return '0 Bytes'
  const i = parseInt(Math.floor(Math.log(bytes) / Math.log(1024)))
  return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i]
}


watch(() => filters.value.global?.value, (newVal) => {
  if (newVal !== null) {
    first.value = 0
    fetchDocuments({ page: 1, limit: rows.value })
  }
}, { debounce: 300 })

onMounted(() => {
  applyColumnMode()
  fetchDocuments({ page: 1, limit: rows.value })
})
</script>

