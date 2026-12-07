<template>
  <Drawer
    :visible="visible"
    position="right"
    :header="title"
    class="!w-full md:!w-[42rem]"
    @update:visible="$emit('update:visible', $event)"
  >
    <template v-if="record">
      <p v-if="subtitle" class="text-sm text-gray-500 -mt-2 mb-4">{{ subtitle }}</p>
      <div v-if="$slots.actions" class="flex flex-wrap gap-2 mb-5">
        <slot name="actions" :record="record" />
      </div>
      <FieldGrid :record="record" :groups="groups" :hide="['title', 'document_name', ...hide]" />
    </template>
  </Drawer>
</template>

<script setup>
import { Drawer } from 'primevue'
import FieldGrid from './FieldGrid.vue'

/** Side panel showing every field of a table row, with optional action buttons */
defineProps({
  visible: { type: Boolean, default: false },
  record: { type: Object, default: null },
  title: { type: String, default: 'Details' },
  subtitle: { type: String, default: '' },
  groups: { type: Array, default: () => [] },
  hide: { type: Array, default: () => [] },
})
defineEmits(['update:visible'])
</script>
