<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { DragDropProvider, type DragEndEvent } from '@dnd-kit/vue'
import { isSortable } from '@dnd-kit/vue/sortable'
import { defaultResourceUrls } from '@dy-kit/yuque-rich-text'
import type { LakeResourceUrls, YuqueRichTextConfig } from '@dy-kit/yuque-rich-text'
import SortableToolbarItem from './SortableToolbarItem.vue'
import { toolbarLabel } from '../toolbarLabels'

type DemoEditorConfig = Pick<YuqueRichTextConfig, 'filterOption' | 'toolbar' | 'resources'>
type ToolbarContext = 'default' | 'table' | 'codeblock'
interface ToolbarEntry { id: string; name: string }

let nextToolbarId = 0
function entry(name: string): ToolbarEntry {
  return { id: `toolbar-${++nextToolbarId}`, name }
}

const defaultHiddenItems = 'file, localFile, video, audio'
const runtimeToolbarDefaults: Record<ToolbarContext, string[]> = { default: [], table: [], codeblock: [] }
let toolbarDefaultsLoaded = false
const props = defineProps<{
  toolbarNames: string[]
  observedGroups: Array<{ label: string; items: MenuItem[] }>
  runtimeError: string
  editorReady: boolean
}>()
const emit = defineEmits<{ apply: [config: DemoEditorConfig] }>()
const customFilter = ref(false)
const hiddenItems = ref(defaultHiddenItems)
const customToolbar = ref(false)
const customResources = ref(false)
const resourceUrls = reactive<LakeResourceUrls>({ ...defaultResourceUrls })
const resourceFields: Array<{ key: keyof LakeResourceUrls; label: string }> = [
  { key: 'lakeCss', label: 'Lake 样式' },
  { key: 'antdCss', label: 'Ant Design 样式' },
  { key: 'react', label: 'React 脚本' },
  { key: 'reactDom', label: 'React DOM 脚本' },
  { key: 'codeMirror', label: 'CodeMirror 脚本' },
  { key: 'kitchen', label: '图标脚本' },
  { key: 'lake', label: 'Lake 编辑器脚本' },
]
const toolbarEntries = reactive<Record<ToolbarContext, ToolbarEntry[]>>({
  default: [],
  table: [],
  codeblock: [],
})
const defaultItems = computed(() => toolbarEntries.default.map((item) => item.name).join(', '))
const tableItems = computed(() => toolbarEntries.table.map((item) => item.name).join(', '))
const codeblockItems = computed(() => toolbarEntries.codeblock.map((item) => item.name).join(', '))
const toolbarNames = computed(() => props.toolbarNames)
const toolbarSearch = ref('')
const toolbarTarget = ref<ToolbarContext>('default')
const toolbarContexts = ['default', 'table', 'codeblock'] as const
interface MenuItem { name: string; label: string }
const observedGroups = computed(() => props.observedGroups)
const runtimeError = computed(() => props.runtimeError)
const editorReady = computed(() => props.editorReady)
const copyStatus = ref('')
const draftSignature = computed(() => JSON.stringify([
  customFilter.value, hiddenItems.value, customToolbar.value,
  defaultItems.value, tableItems.value, codeblockItems.value,
  customResources.value, customResources.value ? resourceUrls : null,
]))
const appliedSignature = ref('')
const isDirty = computed(() => draftSignature.value !== appliedSignature.value)
const filteredToolbarNames = computed(() => toolbarNames.value.filter((name) => {
  const query = toolbarSearch.value.trim().toLowerCase()
  return name.toLowerCase().includes(query) || toolbarLabel(name).toLowerCase().includes(query)
}))
const selectedToolbarEntries = computed(() => toolbarEntries[toolbarTarget.value])
const selectedToolbarItems = computed(() => selectedToolbarEntries.value.map((item) => item.name))
const observedMenuItems = computed(() => {
  const items = new Map<string, MenuItem>()
  for (const group of observedGroups.value) {
    for (const item of group.items) items.set(item.name, item)
  }
  for (const name of names(defaultHiddenItems)) {
    if (!items.has(name)) items.set(name, { name, label: name })
  }
  return [...items.values()]
})
const hiddenNameSet = computed(() => new Set(names(hiddenItems.value)))
const unknownToolbarNames = computed(() => {
  if (!customToolbar.value || !toolbarNames.value.length) return []
  const supported = new Set([...toolbarNames.value, '|'])
  return [...new Set([
    ...names(defaultItems.value), ...names(tableItems.value), ...names(codeblockItems.value),
  ].filter((name) => !supported.has(name)))]
})
const validationError = computed(() => {
  if (customResources.value) {
    for (const { key, label } of resourceFields) {
      try {
        const url = new URL(resourceUrls[key], window.location.href)
        if (!resourceUrls[key].trim() || !['http:', 'https:'].includes(url.protocol)) throw new Error('invalid')
      } catch { return `${label}地址无效；请填写 HTTP(S) 地址或站点内路径。` }
    }
  }
  if (!customToolbar.value) return ''
  if (!toolbarNames.value.length) return '等待 Lake 运行时加载后才能校验工具栏按钮。'
  if (unknownToolbarNames.value.length) return `未知工具栏按钮：${unknownToolbarNames.value.join('、')}`
  return ''
})
const codeSample = computed(() => {
  const lines = ['createYuqueRichText(iframe, {']
  if (customFilter.value) {
    lines.push('  filterOption(config) {')
    lines.push("    console.log('filterOption config.groups:', config.groups)")
    lines.push(`    const hidden = new Set(${JSON.stringify(names(hiddenItems.value))})`)
    lines.push('    return {')
    lines.push('      ...config,')
    lines.push('      groups: config.groups')
    lines.push('        .map(group => ({ ...group, items: group.items.filter(item => !hidden.has(item.name)) }))')
    lines.push('        .filter(group => group.items.length > 0),')
    lines.push('    }')
    lines.push('  },')
  }
  if (customToolbar.value) {
    lines.push('  toolbar: {')
    lines.push(`    default: ${JSON.stringify(names(defaultItems.value))},`)
    if (names(tableItems.value).length) lines.push(`    table: ${JSON.stringify(names(tableItems.value))},`)
    if (names(codeblockItems.value).length) lines.push(`    codeblock: ${JSON.stringify(names(codeblockItems.value))},`)
    lines.push('  },')
  }
  if (customResources.value) {
    lines.push('  resources: {')
    for (const { key } of resourceFields) lines.push(`    ${key}: ${JSON.stringify(resourceUrls[key])},`)
    lines.push('  },')
  }
  lines.push('})')
  return lines.join('\n')
})

function names(value: string): string[] {
  return value.split(/[,，\n]/).map((item) => item.trim()).filter(Boolean)
}

function applyConfig() {
  if (validationError.value) return
  const config: DemoEditorConfig = {}
  if (customFilter.value) {
    const hidden = new Set(names(hiddenItems.value))
    config.filterOption = (menu) => ({
      ...menu,
      groups: menu.groups
        .map((group) => ({
          ...group,
          items: group.items.filter((item) => !hidden.has(item.name)),
        }))
        .filter((group) => group.items.length > 0),
    })
  }
  if (customToolbar.value) {
    const table = names(tableItems.value)
    const codeblock = names(codeblockItems.value)
    config.toolbar = {
      default: names(defaultItems.value),
      ...(table.length ? { table } : {}),
      ...(codeblock.length ? { codeblock } : {}),
    }
  }
  if (customResources.value) config.resources = { ...resourceUrls }
  emit('apply', config)
  appliedSignature.value = draftSignature.value
}

function appendToolbarItem(name: string) {
  customToolbar.value = true
  const selected = selectedToolbarItems.value
  if (name !== '|' && selected.includes(name)) return
  selectedToolbarEntries.value.push(entry(name))
}

function removeToolbarItem(index: number) {
  customToolbar.value = true
  selectedToolbarEntries.value.splice(index, 1)
}

function onToolbarDragEnd(event: DragEndEvent) {
  if (event.canceled || !isSortable(event.operation.source)) return
  const { initialIndex, index } = event.operation.source
  if (initialIndex === index) return
  const selected = selectedToolbarEntries.value
  const [moved] = selected.splice(initialIndex, 1)
  selected.splice(index, 0, moved)
  customToolbar.value = true
}

function clearToolbarItems() {
  customToolbar.value = true
  selectedToolbarEntries.value.splice(0)
}

function toggleHiddenItem(name: string) {
  customFilter.value = true
  const hidden = new Set(names(hiddenItems.value))
  if (hidden.has(name)) hidden.delete(name)
  else hidden.add(name)
  hiddenItems.value = [...hidden].join(', ')
}

async function copyCode() {
  try {
    await navigator.clipboard.writeText(codeSample.value)
    copyStatus.value = '已复制当前配置代码'
  } catch {
    copyStatus.value = '复制失败，请手动选择代码'
  }
}

function restoreDefaults() {
  customFilter.value = false
  hiddenItems.value = defaultHiddenItems
  customToolbar.value = false
  customResources.value = false
  Object.assign(resourceUrls, defaultResourceUrls)
  for (const context of toolbarContexts) toolbarEntries[context] = runtimeToolbarDefaults[context].map(entry)
  applyConfig()
}

function setToolbarDefaults(defaults: Record<ToolbarContext, string[]>) {
  for (const context of toolbarContexts) runtimeToolbarDefaults[context] = defaults[context]
  if (toolbarDefaultsLoaded) return
  toolbarDefaultsLoaded = true
  if (customToolbar.value) return
  for (const context of toolbarContexts) toolbarEntries[context] = defaults[context].map(entry)
  appliedSignature.value = draftSignature.value
}

defineExpose({ setToolbarDefaults })
</script>

<template>
  <section class="config-panel" aria-label="菜单与工具栏配置调试">
        <div class="config-intro">
          <h2>菜单与工具栏配置</h2>
          <p>点选、排序、应用；右侧编辑器会使用新配置重新挂载。</p>
        </div>
        <form class="config-form" @submit.prevent="applyConfig">
        <section class="config-section" aria-label="插入菜单过滤">
          <div class="section-heading">
            <label class="config-toggle"><input v-model="customFilter" type="checkbox" /> 自定义插入菜单过滤</label>
            <span>点选菜单项切换隐藏状态，应用后打开编辑器的 + 查看结果。</span>
          </div>
          <div class="item-list">
            <button
              v-for="item in observedMenuItems" :key="item.name" type="button"
              class="item-chip" :class="{ 'is-hidden': hiddenNameSet.has(item.name) }"
              :aria-pressed="hiddenNameSet.has(item.name)" @click="toggleHiddenItem(item.name)"
            >{{ item.label }} <code v-if="item.label !== item.name">{{ item.name }}</code> <span>{{ hiddenNameSet.has(item.name) ? '已隐藏' : '保留' }}</span></button>
          </div>
          <p class="config-hint">{{ observedGroups.length ? `已预加载 ${observedGroups.length} 个运行时菜单分组；原始 config.groups 已打印到控制台。` : '正在预加载插入菜单项…' }}</p>
          <details v-if="observedGroups.length" class="inspector-details">
            <summary>查看菜单分组与原始项名</summary>
            <div v-for="group in observedGroups" :key="group.label" class="menu-group">
              <strong>{{ group.label }}</strong><code>{{ group.items.map((item) => `${item.label} (${item.name})`).join('、') }}</code>
            </div>
          </details>
        </section>

        <section class="config-section" aria-label="顶部工具栏">
          <div class="section-heading">
            <label class="config-toggle"><input v-model="customToolbar" type="checkbox" /> 自定义顶部工具栏</label>
            <span>初始列表来自 Lake 默认配置；点选加入、拖动排序，应用后右侧生效。</span>
          </div>
          <div class="context-tabs" aria-label="工具栏选区">
            <button v-for="context in toolbarContexts" :key="context" type="button"
              :class="{ active: toolbarTarget === context }" :aria-pressed="toolbarTarget === context"
              @click="toolbarTarget = context"
            >{{ context === 'default' ? '普通文本' : context === 'table' ? '表格' : '代码块' }}</button>
          </div>
          <DragDropProvider @dragEnd="onToolbarDragEnd">
            <div class="selected-items" role="list" aria-label="已选工具栏按钮，拖动手柄排序">
              <span v-if="!selectedToolbarEntries.length" class="config-hint">{{ !toolbarDefaultsLoaded ? '正在读取运行时默认工具栏…' : toolbarTarget === 'default' ? '普通文本工具栏将不显示按钮' : '留空时沿用运行时默认工具栏' }}</span>
              <SortableToolbarItem v-for="(item, index) in selectedToolbarEntries" :key="item.id"
                :id="item.id" :index="index" :name="item.name" @remove="removeToolbarItem(index)" />
            </div>
          </DragDropProvider>
          <p class="config-hint">此处展示完整按钮顺序；右侧空间不足时，Lake 会把部分按钮收进“…”菜单。</p>
          <div class="palette-tools">
            <input v-model="toolbarSearch" type="search" placeholder="搜索中文名称或 API 名称" aria-label="搜索工具栏按钮" />
            <button type="button" @click="appendToolbarItem('|')">添加分隔线 |</button>
            <button type="button" @click="clearToolbarItems">清空当前选区</button>
          </div>
          <div class="item-list palette-list">
            <span v-if="!toolbarNames.length" class="config-hint">等待 Lake 运行时加载…</span>
            <button v-for="name in filteredToolbarNames" :key="name" type="button" class="item-chip"
              :disabled="selectedToolbarItems.includes(name)" @click="appendToolbarItem(name)"
            >+ {{ toolbarLabel(name) }} <code>{{ name }}</code></button>
          </div>
          <p class="config-hint">当前运行时提供 {{ toolbarNames.length }} 个按钮名称；普通文本、表格、代码块可分别配置。</p>
        </section>

        <section class="config-section" aria-label="运行时资源地址">
          <div class="section-heading">
            <label class="config-toggle"><input v-model="customResources" type="checkbox" /> 自定义运行时资源地址</label>
            <span>把下载后的脚本和样式部署到自己的站点，再填写对应地址。</span>
          </div>
          <div v-if="customResources" class="resource-fields">
            <label v-for="field in resourceFields" :key="field.key">
              <span>{{ field.label }} <code>{{ field.key }}</code></span>
              <input v-model.trim="resourceUrls[field.key]" type="text" :aria-label="field.label + '地址'" spellcheck="false" />
            </label>
          </div>
          <p class="config-hint">支持 https://example.com/file.js、/assets/file.js 和 ./assets/file.js；脚本加载顺序保持不变，编辑器与只读预览都会使用这些地址。</p>
        </section>

        <p v-if="validationError" class="config-error" role="alert">{{ validationError }}</p>
        <p v-if="runtimeError" class="config-error" role="alert">运行时错误：{{ runtimeError }}</p>
        <div class="config-actions">
          <button type="submit" :disabled="!!validationError || !isDirty">应用配置</button>
          <button type="button" @click="restoreDefaults">恢复默认</button>
          <span>{{ isDirty ? '修改尚未应用' : runtimeError ? '配置应用失败' : editorReady ? '当前配置已生效' : '正在应用配置…' }}；重建编辑器时保留正文与预览。</span>
        </div>
        <details class="inspector-details code-details">
          <summary>查看并复制配置草稿代码</summary>
          <button type="button" @click="copyCode">复制代码</button>
          <span role="status">{{ copyStatus }}</span>
          <pre>{{ codeSample }}</pre>
        </details>
        </form>
  </section>
</template>
