<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, ref, watch } from 'vue'
import { createScrollSync, sanitizeRichTextHtml, toImageFile } from '@dy-kit/yuque-rich-text'
import type { ContentType, LakeEditorInstance, YuqueRichTextConfig } from '@dy-kit/yuque-rich-text'
import YuqueEditor from '../components/YuqueEditor.vue'
import { sampleHtml } from '../sample'

const ReactHost = defineAsyncComponent(() => import('../components/ReactHost.vue'))
const props = defineProps<{
  framework: 'Vue' | 'React'
  modelValue: string
  editorConfig: Pick<YuqueRichTextConfig, 'filterOption' | 'toolbar' | 'resources'>
  inspectMenu: boolean
  advancedMode: boolean
}>()
const implementation = computed(() => props.framework === 'Vue' ? YuqueEditor : ReactHost)
const emit = defineEmits<{
  'update:modelValue': [html: string]
  'toolbar-items': [items: string[]]
  'toolbar-defaults': [items: { default: string[]; table: string[]; codeblock: string[] }]
  'menu-groups': [groups: Array<{ label: string; items: Array<{ name: string; label: string }> }>]
  loading: []
  'demo-error': [message: string]
}>()

let editor: LakeEditorInstance | null = null
let viewer: LakeEditorInstance | null = null
let pendingDocument: { html: string; lake: string } | undefined
const htmlPreviewFrame = ref<HTMLIFrameElement | null>(null)
const html = computed({ get: () => props.modelValue, set: (value) => emit('update:modelValue', value) })
const syncEnabled = ref(true)
const views = { preview: '实时预览', html: 'HTML', markdown: 'Markdown', lake: 'Lake', description: '摘要' }
const view = ref<keyof typeof views>('preview')
const output = ref('')
const copyStatus = ref('')
const count = ref(0)

function refreshOutput() {
  copyStatus.value = ''
  count.value = editor?.wordCount() ?? 0
  try {
    output.value = view.value === 'preview' ? '' : editor?.getContent(view.value) ?? ''
  } catch (error) {
    output.value = ''
    copyStatus.value = error instanceof Error ? error.message : '读取失败'
  }
}

watch(view, refreshOutput)

async function copyOutput() {
  try {
    await navigator.clipboard.writeText(output.value)
    copyStatus.value = '已复制'
  } catch {
    copyStatus.value = '请手动复制'
  }
}
const status = ref('等待运行时加载')
const scrollSync = createScrollSync()
const previewInsets = ref<Record<string, string>>({})
let editorLayout: ResizeObserver | undefined
let viewerLayout: ResizeObserver | undefined

function alignPreview() {
  if (editor && viewer && view.value === 'preview') scrollSync.onEditorScroll(editor.getScrollProgress())
}

function observeEditorLayout(frame: Window) {
  const wrap = frame.document.querySelector<HTMLElement>('.ne-editor-wrap')
  const engine = frame.document.querySelector<HTMLElement>('.ne-engine')
  if (!wrap || !engine) return
  editorLayout = new ResizeObserver(() => {
    if (!wrap.clientHeight) return
    // 预览与编辑区共用正文起点，并为 Lake 的末行光标留出相同高度。
    previewInsets.value = {
      '--toolbar-height': `${wrap.getBoundingClientRect().top}px`,
      '--cursor-height': frame.getComputedStyle(engine).lineHeight,
    }
  })
  editorLayout.observe(wrap)
}
let inspectionToken = 0
const localImageUrls = new Set<string>()
const localImageCount = ref(0)
const previewAsHtml = computed(() => localImageCount.value > 0)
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
        label: String(group.title ?? group.name ?? (index === 0 ? '文本与列表' : `分组 ${index + 1}`)),
        items: group.items.map((item) => ({ name: item.name, label: typeof item.label === 'string' && item.label ? item.label : item.name })),
      })))
      return props.editorConfig.filterOption?.(menu) ?? menu
  }
  return config
})

watch(syncEnabled, (enabled) => scrollSync.setEnabled(enabled))
watch(previewAsHtml, (enabled) => {
  viewerLayout?.disconnect()
  viewer = null
  scrollSync.bindViewer(null)
  if (!enabled) {
    htmlPreviewDocument?.removeEventListener('scroll', onHtmlPreviewScroll, true)
    htmlPreviewDocument = null
  }
})
watch(implementation, () => {
  if (previewAsHtml.value) return
  viewerLayout?.disconnect()
  viewer = null
  scrollSync.bindViewer(null)
})
watch([effectiveEditorConfig, implementation], () => {
  editorLayout?.disconnect()
  if (editor) pendingDocument = { html: props.modelValue, lake: editor.getContent('lake') }
  emit('loading')
  status.value = '加载中…'
  editor = null
  scrollSync.bindEditor(null)
  refreshOutput()
})
onBeforeUnmount(() => {
  editorLayout?.disconnect()
  viewerLayout?.disconnect()
  scrollSync.destroy()
  htmlPreviewDocument?.removeEventListener('scroll', onHtmlPreviewScroll, true)
})

function onEditorReady(instance: LakeEditorInstance) {
  editor = instance
  if (pendingDocument?.html === props.modelValue) instance.setValue(pendingDocument.lake, 'lake')
  pendingDocument = undefined
  viewer?.setValue(instance.getContent('lake'), 'lake')
  refreshOutput()
  scrollSync.bindEditor(instance)
  const frameWindow = document.querySelector<HTMLIFrameElement>('iframe[title="富文本编辑器"]')?.contentWindow as
    | (Window & { Doc?: {
      toolbarItems?: Record<string, string>
      ToolbarOptionHelper?: { start: () => { getOption: () => { agentConfig?: Record<string, { items: string[] }> } } }
    } }) | null
  const runtime = frameWindow?.Doc
  if (frameWindow) observeEditorLayout(frameWindow)
  const toolbarItems = runtime?.toolbarItems ?? {}
  emit('toolbar-items', Object.keys(toolbarItems).sort())
  const runtimeDefaults = runtime?.ToolbarOptionHelper?.start().getOption().agentConfig
  if (runtimeDefaults) {
    const keys = new Map(Object.entries(toolbarItems).map(([key, value]) => [value, key]))
    const names = (context: string) => (runtimeDefaults[context]?.items ?? []).map((item) => item === '|' ? item : keys.get(item) ?? item)
    emit('toolbar-defaults', { default: names('default'), table: names('table'), codeblock: names('codeblock') })
  }
  status.value = '已就绪'
  if (props.inspectMenu) preloadMenu(instance)
}

function preloadMenu(instance: LakeEditorInstance) {
  const token = ++inspectionToken
  setTimeout(() => {
    if (editor !== instance || token !== inspectionToken || !props.inspectMenu) return
    const frameDocument = document.querySelector<HTMLIFrameElement>('iframe[title="富文本编辑器"]')?.contentDocument
    const button = frameDocument?.querySelector<HTMLButtonElement>('[data-testid="ui-toolbar-card-select-button"]')
    if (!button) return
    frameDocument?.querySelector<HTMLElement>('.ne-engine')?.focus({ preventScroll: true })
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
  refreshOutput()
  viewer?.setValue(content.lake, 'lake')
}

function onViewerReady(instance: LakeEditorInstance) {
  viewerLayout?.disconnect()
  viewer = instance
  if (editor) instance.setValue(editor.getContent('lake'), 'lake')
  scrollSync.bindViewer(instance)
  const frame = document.querySelector<HTMLIFrameElement>('iframe[title="富文本预览"]')
  const root = frame?.contentDocument?.getElementById('root')
  if (frame && root) {
    viewerLayout = new ResizeObserver(alignPreview)
    viewerLayout.observe(frame)
    viewerLayout.observe(root)
  }
}

function reset() {
  if (!window.confirm('恢复示例正文？当前编辑内容将被替换。')) return
  html.value = sampleHtml
  editor?.setContent(sampleHtml)
  localImageUrls.clear()
  localImageCount.value = 0
  refreshOutput()
}

function onError(error: Error) {
  status.value = `编辑器加载失败：${error.message}`
  emit('demo-error', error.message)
}

defineExpose({
  appendContent: (value: string, breakLine = false) => editor?.appendContent(value, breakLine),
  wordCount: () => editor?.wordCount() ?? 0,
  isEmpty: () => editor?.isEmpty() ?? true,
  getContent: (type: ContentType) => editor?.getContent(type) ?? '',
  focusToStart: (offset = 0) => editor?.focusToStart(offset),
  reset,
})
</script>

<template>
  <div class="columns">
    <section class="panel">
      <div class="panel-heading">
        <h2>编辑器</h2>
        <span class="demo-status" :class="{ ready: status === '已就绪' }" role="status">{{ status }}</span>
        <span class="count">{{ count }} 字</span>
        <button type="button" @click="reset">重置示例</button>
      </div>
      <component :is="implementation" v-model="html" :config="effectiveEditorConfig" :sanitize-html="sanitizeWithLocalImages" title="富文本编辑器"
        @ready="onEditorReady" @change="onEditorChange" @scroll="scrollSync.onEditorScroll"
        @save="status = '收到保存快捷键，请接入项目的保存逻辑'" @error="onError" />
    </section>
    <section class="panel preview-panel" :style="previewInsets">
      <div class="panel-heading">
        <div class="view-tabs" role="group" aria-label="预览与输出格式">
          <button v-for="(label, key) in views" :key="key" type="button" :aria-pressed="view === key" @click="view = key">{{ label }}</button>
        </div>
        <label v-if="view === 'preview'" class="sync"><input v-model="syncEnabled" type="checkbox" />同步滚动</label>
        <button v-else type="button" :disabled="!output" @click="copyOutput">{{ copyStatus || '复制' }}</button>
      </div>
      <textarea v-if="view !== 'preview'" class="demo-frame source-output" :value="output" readonly spellcheck="false" :aria-label="views[view]"></textarea>
      <iframe v-if="previewAsHtml" v-show="view === 'preview'" ref="htmlPreviewFrame" class="demo-frame" title="富文本预览"
        sandbox="allow-same-origin" :srcdoc="previewDocument" @load="bindHtmlPreview"></iframe>
      <component :is="implementation" v-else v-show="view === 'preview'" model-value="" :config="viewerConfig" readonly title="富文本预览"
        @ready="onViewerReady" @scroll="scrollSync.onViewerScroll" @error="onError" />
    </section>
  </div>
</template>
