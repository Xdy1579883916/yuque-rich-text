<script setup lang="ts">
import { computed, ref } from 'vue'
import { useSortable } from '@dnd-kit/vue/sortable'
import { toolbarLabel } from '../toolbarLabels'

const props = defineProps<{ id: string; index: number; name: string }>()
const emit = defineEmits<{ remove: [] }>()
const element = ref<HTMLElement | null>(null)
const handle = ref<HTMLElement | null>(null)
const { isDragging, isDropTarget } = useSortable({
  id: computed(() => props.id),
  index: computed(() => props.index),
  element,
  handle,
})
</script>

<template>
  <div ref="element" class="selected-item" :class="{ dragging: isDragging, 'drop-target': isDropTarget }" role="listitem">
    <button ref="handle" type="button" class="drag-handle" :aria-label="`拖动${toolbarLabel(name)}排序`" title="拖动排序">⠿</button>
    <span>{{ toolbarLabel(name) }}</span><code>{{ name }}</code>
    <button type="button" :aria-label="`移除${toolbarLabel(name)}`" @click="emit('remove')">×</button>
  </div>
</template>
