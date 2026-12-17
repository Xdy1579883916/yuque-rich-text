<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watchEffect } from 'vue'
import { createElement, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { LakeEditorInstance, YuqueRichTextConfig } from '@dy-kit/yuque-rich-text'
import YuqueEditor from './YuqueEditor'

const props = defineProps<{
  modelValue: string
  config?: YuqueRichTextConfig
  readonly?: boolean
  title: string
  sanitizeHtml?: (html: string) => string
}>()
const emit = defineEmits<{
  'update:modelValue': [html: string]
  ready: [instance: LakeEditorInstance]
  change: [content: { html: string; lake: string }]
  scroll: [progress: number]
  save: []
  error: [error: Error]
}>()
const host = ref<HTMLDivElement | null>(null)
let root: Root | undefined
onMounted(() => {
  root = createRoot(host.value!)
  watchEffect(() => {
    root?.render(createElement(StrictMode, null, createElement(YuqueEditor, {
      value: props.modelValue,
      config: props.config,
      readOnly: props.readonly,
      title: props.title,
      sanitizeHtml: props.sanitizeHtml,
      onReady: editor => emit('ready', editor),
      onChange(html, lake) {
        emit('update:modelValue', html)
        emit('change', { html, lake })
      },
      onScroll: progress => emit('scroll', progress),
      onSave: () => emit('save'),
      onError: error => emit('error', error),
    })))
  })
})
onBeforeUnmount(() => root?.unmount())
</script>

<template><div ref="host"></div></template>
