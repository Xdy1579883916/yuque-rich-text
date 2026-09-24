<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { createScrollSync, sanitizeRichTextHtml, toImageFile } from '@dy-kit/yuque-rich-text'
import type { LakeEditorInstance, YuqueRichTextConfig } from '@dy-kit/yuque-rich-text'
import YuqueEditor from '../components/YuqueEditor.vue'
import { sampleHtml } from '../sample'

const props = defineProps<{
  modelValue: string
  editorConfig: Pick<YuqueRichTextConfig, 'filterOption' | 'toolbar' | 'resources'>
  inspectMenu: boolean
  advancedMode: boolean
}>()
const emit = defineEmits<{
  'update:modelValue': [html: string]
  'toolbar-items': [items: string[]]
  'toolbar-defaults': [items: { default: string[]; table: string[]; codeblock: string[] }]
  'menu-groups': [groups: Array<{ label: string; items: Array<{ name: string; label: string }> }>]
  'demo-error': [message: string]
}>()

const editorRef = ref<InstanceType<typeof YuqueEditor> | null>(null)
const viewerRef = ref<InstanceType<typeof YuqueEditor> | null>(null)
const htmlPreviewFrame = ref<HTMLIFrameElement | null>(null)
const html = computed({ get: () => props.modelValue, set: (value) => emit('update:modelValue', value) })
const syncEnabled = ref(true)
const status = ref('等待运行时加载')
const scrollSync = createScrollSync()
let editor: LakeEditorInstance | null = null
let latestLake = ''
let inspectionToken = 0
const localImageUrls = new Set<string>()
const localImageCount = ref(0)
const previewAsHtml = computed(() => props.advancedMode || localImageCount.value > 0)
const viewerConfig = computed(() => ({ resources: props.editorConfig.resources }))
const previewDocument = computed(() => `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>body{margin:0;padding:16px 24px;font:14px/1.65 Inter,"PingFang SC","Microsoft YaHei",sans-serif;color:#172030;overflow-wrap:anywhere}img,table{max-width:100%}img{height:auto}p{margin:0 0 12px}h1,h2,h3{margin:0 0 12px}</style></head><body>${sanitizeWithLocalImages(html.value)}</body></html>`)
let htmlPreviewDocument: Document | null = null

function onHtmlPreviewScroll() {
  const scroll = htmlPreviewDocument?.scrollingElement
  if (!scroll) return
  const max = scroll.scrollHeight - scroll.clientHeight
  scrollSync.onViewerScroll(max > 0 ? scroll.scrollTop / max : 0)
}

function bindHtmlPreview() {
  htmlPreviewDocument?.removeEventListener('scroll', onHtmlPreviewScroll, true)
  htmlPreviewDocument = htmlPreviewFrame.value?.contentDocument ?? null
  const scroll = htmlPreviewDocument?.scrollingElement
  if (!scroll) return
  scrollSync.bindViewer({
    getScrollProgress: () => {
      const max = scroll.scrollHeight - scroll.clientHeight
      return max > 0 ? scroll.scrollTop / max : 0
    },
    setScrollProgress: (progress) => {
      const max = Math.max(0, scroll.scrollHeight - scroll.clientHeight)
      scroll.scrollTop = Math.round(max * Math.min(1, Math.max(0, progress)))
    },
  })
  htmlPreviewDocument?.addEventListener('scroll', onHtmlPreviewScroll, true)
}

function sanitizeWithLocalImages(content: string) {
  return sanitizeRichTextHtml(content, { allowedImageUrls: localImageUrls })
}

const effectiveEditorConfig = computed(() => {
  if (!props.inspectMenu && !props.advancedMode) return props.editorConfig
  const config: Pick<YuqueRichTextConfig, 'filterOption' | 'toolbar' | 'upload' | 'resources'> = {
    ...props.editorConfig,
  }
  if (props.advancedMode) config.upload = { uploadImage: async ({ data }) => {
    const file = toImageFile(data)
    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(reader.error ?? new Error('图片读取失败'))
      reader.readAsDataURL(file)
    })
    // Lake adds `?date=...` to image URLs. Keep it in the fragment so the data URL remains valid.
    const url = `${base64}#`
    localImageUrls.add(url)
    localImageCount.value = localImageUrls.size
    return { url, size: file.size, filename: file.name }
  } }
  if (props.inspectMenu) config.filterOption = (menu) => {
      console.log('[playground] filterOption config.groups:', menu.groups)
      emit('menu-groups', menu.groups.map((group, index) => ({
        label: String(group.title ?? group.name ?? `分组 ${index + 1}`),
        items: group.items.map((item) => ({ name: item.name, label: typeof item.label === 'string' && item.label ? item.label : item.name })),
      })))
      return props.editorConfig.filterOption?.(menu) ?? menu
  }
  return config
})

watch(syncEnabled, (enabled) => scrollSync.setEnabled(enabled))
watch(previewAsHtml, (enabled) => {
  scrollSync.bindViewer(null)
  if (!enabled) {
    htmlPreviewDocument?.removeEventListener('scroll', onHtmlPreviewScroll, true)
    htmlPreviewDocument = null
  }
})
watch(effectiveEditorConfig, () => { status.value = '正在应用编辑器配置…'; editor = null; scrollSync.bindEditor(null) })
onBeforeUnmount(() => {
  scrollSync.destroy()
  htmlPreviewDocument?.removeEventListener('scroll', onHtmlPreviewScroll, true)
})

function onEditorReady(instance: LakeEditorInstance) {
  editor = instance
  scrollSync.bindEditor(instance)
  const frameWindow = document.querySelector<HTMLIFrameElement>('iframe[title="Vue 富文本编辑器"]')?.contentWindow as
    | (Window & { Doc?: {
      toolbarItems?: Record<string, string>
      ToolbarOptionHelper?: { start: () => { getOption: () => { agentConfig?: Record<string, { items: string[] }> } } }
    } }) | null
  const runtime = frameWindow?.Doc
  const toolbarItems = runtime?.toolbarItems ?? {}
  emit('toolbar-items', Object.keys(toolbarItems).sort())
  const runtimeDefaults = runtime?.ToolbarOptionHelper?.start().getOption().agentConfig
  if (runtimeDefaults) {
    const keys = new Map(Object.entries(toolbarItems).map(([key, value]) => [value, key]))
    const names = (context: string) => (runtimeDefaults[context]?.items ?? []).map((item) => item === '|' ? item : keys.get(item) ?? item)
    emit('toolbar-defaults', { default: names('default'), table: names('table'), codeblock: names('codeblock') })
  }
  status.value = 'Vue 编辑器已就绪'
  if (props.inspectMenu) preloadMenu(instance)
}

function preloadMenu(instance: LakeEditorInstance) {
  const token = ++inspectionToken
  setTimeout(() => {
    if (editor !== instance || token !== inspectionToken || !props.inspectMenu) return
    const frameDocument = document.querySelector<HTMLIFrameElement>('iframe[title="Vue 富文本编辑器"]')?.contentDocument
    const button = frameDocument?.querySelector<HTMLButtonElement>('[data-testid="ui-toolbar-card-select-button"]')
    if (!button) return
    frameDocument?.querySelector<HTMLElement>('.ne-engine')?.focus()
    if (button.disabled) return
    button.click()
    setTimeout(() => {
      if (editor !== instance || token !== inspectionToken) return
      frameDocument?.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
      frameDocument?.body.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    }, 1000)
  }, 0)
}

function onEditorChange(content: { html: string; lake: string }) {
  latestLake = content.lake
  viewerRef.value?.setValue(content.lake, 'lake')
}

function onViewerReady(instance: LakeEditorInstance) {
  scrollSync.bindViewer(instance)
  if (latestLake) instance.setValue(latestLake, 'lake')
}

function reset() {
  latestLake = ''
  html.value = sampleHtml
  editorRef.value?.setContent(sampleHtml)
  viewerRef.value?.setValue(sampleHtml)
  localImageUrls.clear()
  localImageCount.value = 0
}

function onError(error: Error) {
  status.value = `编辑器加载失败：${error.message}`
  emit('demo-error', error.message)
}

defineExpose({
  appendContent: (value: string, breakLine = false) => editorRef.value?.appendContent(value, breakLine),
  wordCount: () => editorRef.value?.wordCount() ?? 0,
  isEmpty: () => editorRef.value?.isEmpty() ?? true,
  getContent: (type: 'lake' | 'text/html' | 'description') => editorRef.value?.getContent(type) ?? '',
  focusToStart: (offset = 0) => editorRef.value?.focusToStart(offset),
  reset,
})
</script>

<template>
  <div class="demo-controls">
    <div class="demo-status" role="status">{{ status }}</div>
    <div class="toolbar">
      <label><input v-model="syncEnabled" type="checkbox" /> 同步滚动</label>
      <button type="button" @click="reset">重置示例</button>
      <span>{{ advancedMode ? '图片上传转成 base64，仅用于本地演练。' : '图片上传可通过应用的回调接入。' }}</span>
    </div>
  </div>
  <div class="columns">
    <section class="panel">
      <div class="panel-heading"><h2>编辑器</h2><span>Vue 组件接入</span></div>
      <YuqueEditor ref="editorRef" v-model="html" :config="effectiveEditorConfig" :sanitize-html="sanitizeWithLocalImages" title="Vue 富文本编辑器"
        @ready="onEditorReady" @change="onEditorChange" @scroll="scrollSync.onEditorScroll"
        @save="status = '收到保存快捷键，请接入项目的保存逻辑'" @error="onError" />
    </section>
    <section class="panel">
      <div class="panel-heading"><h2>实时预览</h2><span>{{ previewAsHtml ? '本地 HTML' : 'Lake / HTML' }}</span></div>
      <iframe v-if="previewAsHtml" ref="htmlPreviewFrame" class="demo-frame" title="Vue 富文本预览"
        sandbox="allow-same-origin" :srcdoc="previewDocument" @load="bindHtmlPreview"></iframe>
      <YuqueEditor v-else ref="viewerRef" :model-value="modelValue" :config="viewerConfig" readonly title="Vue 富文本预览"
        @ready="onViewerReady" @scroll="scrollSync.onViewerScroll" @error="onError" />
    </section>
  </div>
  <details class="output"><summary>查看当前 HTML</summary><pre>{{ html }}</pre></details>
</template>
