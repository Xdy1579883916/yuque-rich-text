<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { createYuqueRichText, sanitizeRichTextHtml } from '@dy-kit/yuque-rich-text'
import type { LakeEditorInstance, YuqueRichTextConfig, YuqueRichTextController } from '@dy-kit/yuque-rich-text'

const props = withDefaults(defineProps<{
  modelValue: string
  config?: Omit<YuqueRichTextConfig, 'value' | 'format' | 'isview' | 'onReady' | 'onChange' | 'onScroll' | 'onSave' | 'onError'>
  readonly?: boolean
  title?: string
  sanitizeHtml?: (html: string) => string
}>(), { readonly: false, title: '富文本编辑器' })
const emit = defineEmits<{
  'update:modelValue': [html: string]
  ready: [instance: LakeEditorInstance]
  change: [content: { html: string; lake: string }]
  scroll: [progress: number]
  save: []
  error: [error: Error]
}>()

const frame = ref<HTMLIFrameElement | null>(null)
let controller: YuqueRichTextController | null = null
let instance: LakeEditorInstance | null = null
let lastEmittedHtml = ''

function mount() {
  if (!frame.value) return
  controller?.destroy()
  instance = null
  controller = createYuqueRichText(frame.value, {
    ...props.config,
    value: props.modelValue,
    format: 'html',
    isview: props.readonly,
    onReady(editor) {
      instance = editor
      emit('ready', editor)
    },
    onChange(lake) {
      if (!instance) return
      const html = (props.sanitizeHtml ?? sanitizeRichTextHtml)(instance.getContent('text/html'))
      lastEmittedHtml = html
      emit('update:modelValue', html)
      emit('change', { html, lake })
    },
    onScroll: (progress) => emit('scroll', progress),
    onSave: () => emit('save'),
    onError: (error) => emit('error', error),
  })
  void controller.ready.catch(() => {})
}

watch(() => [props.config, props.readonly], mount)
watch(() => props.modelValue, (value) => {
  if (value === lastEmittedHtml) return
  instance?.setValue(value, 'html')
})
onMounted(mount)
onBeforeUnmount(() => controller?.destroy())

defineExpose({
  getInstance: () => instance,
  setValue: (value: string, format: 'lake' | 'html' = 'html') => instance?.setValue(value, format),
  setContent: (value: string, type: 'text/html' | 'text/lake' = 'text/html') => instance?.setContent(value, type),
  appendContent: (value: string, breakLine = false) => instance?.appendContent(value, breakLine),
  getContent: (type: 'lake' | 'text/html' | 'description') => instance?.getContent(type) ?? '',
  wordCount: () => instance?.wordCount() ?? 0,
  isEmpty: () => instance?.isEmpty() ?? true,
  focusToStart: (offset = 0) => instance?.focusToStart(offset),
})
</script>

<template>
  <iframe ref="frame" class="demo-frame" :title="title"></iframe>
</template>

<style scoped>
.demo-frame { display: block; width: 100%; min-height: 480px; border: 1px solid #e5e7eb; border-radius: 8px; background: #fff; }
</style>
