<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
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

const defaultHiddenItems = ['file', 'localFile', 'video', 'audio']
const runtimeToolbarDefaults: Record<ToolbarContext, string[]> = { default: [], table: [], codeblock: [] }
const toolbarDefaultsLoaded = ref(false)
const props = defineProps<{
  toolbarNames: string[]
  observedGroups: Array<{ label: string; items: MenuItem[] }>
  runtimeError: string
  editorReady: boolean
}>()
const emit = defineEmits<{ apply: [config: DemoEditorConfig] }>()
const sections = ['插入菜单', '工具栏', '资源地址', '配置代码']
const section = ref(sections[0])
const menuSearch = ref('')
const hiddenOnly = ref(false)
const hiddenItems = ref(new Set(defaultHiddenItems))
const customFilter = computed(() => hiddenItems.value.size !== defaultHiddenItems.length ||
  defaultHiddenItems.some(name => !hiddenItems.value.has(name)))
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
const defaultItems = computed(() => toolbarEntries.default.map(item => item.name))
const tableItems = computed(() => toolbarEntries.table.map(item => item.name))
const codeblockItems = computed(() => toolbarEntries.codeblock.map(item => item.name))
const toolbarSearch = ref('')
const toolbarTarget = ref<ToolbarContext>('default')
const toolbarContexts = ['default', 'table', 'codeblock'] as const
const customToolbar = computed(() => toolbarContexts.some(context => {
  const defaults = runtimeToolbarDefaults[context]
  const items = toolbarEntries[context]
  return items.length !== defaults.length || items.some((item, index) => item.name !== defaults[index])
}))
interface MenuItem { name: string; label: string }
const copyStatus = ref('')
const filteredToolbarNames = computed(() => props.toolbarNames.filter((name) => {
  const query = toolbarSearch.value.trim().toLowerCase()
  return name.toLowerCase().includes(query) || toolbarLabel(name).toLowerCase().includes(query)
}))
const selectedToolbarEntries = computed(() => toolbarEntries[toolbarTarget.value])
const selectedToolbarItems = computed(() => selectedToolbarEntries.value.map((item) => item.name))
const menuGroups = computed(() => {
  const query = menuSearch.value.trim().toLowerCase()
  return props.observedGroups.map(group => ({
    label: group.label,
    items: group.items.filter(item =>
      (!hiddenOnly.value || hiddenItems.value.has(item.name)) &&
      [item.name, item.label, group.label].some(text => text.toLowerCase().includes(query))),
  })).filter(group => group.items.length)
})
const unknownToolbarNames = computed(() => {
  if (!customToolbar.value || !props.toolbarNames.length) return []
  const supported = new Set([...props.toolbarNames, '|'])
  return [...new Set([
    ...defaultItems.value, ...tableItems.value, ...codeblockItems.value,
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
  if (!props.toolbarNames.length) return '等待 Lake 运行时加载后才能校验工具栏按钮。'
  if (unknownToolbarNames.value.length) return `未知工具栏按钮：${unknownToolbarNames.value.join('、')}`
  return ''
})
const codeSample = computed(() => {
  const lines = ['createYuqueRichText(iframe, {']
  if (customFilter.value) {
    lines.push('  filterOption(config) {')
    lines.push(`    const hidden = new Set(${JSON.stringify([...hiddenItems.value].sort())})`)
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
    lines.push(`    default: ${JSON.stringify(defaultItems.value)},`)
    if (tableItems.value.length) lines.push(`    table: ${JSON.stringify(tableItems.value)},`)
    if (codeblockItems.value.length) lines.push(`    codeblock: ${JSON.stringify(codeblockItems.value)},`)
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

const appliedCode = ref(codeSample.value)
const isDirty = computed(() => codeSample.value !== appliedCode.value)
watch(codeSample, () => { copyStatus.value = '' })

function applyConfig() {
  if (validationError.value || (!isDirty.value && !props.runtimeError)) return
  const config: DemoEditorConfig = {}
  if (customFilter.value) {
    const hidden = new Set(hiddenItems.value)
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
    const table = tableItems.value
    const codeblock = codeblockItems.value
    config.toolbar = {
      default: defaultItems.value,
      ...(table.length ? { table } : {}),
      ...(codeblock.length ? { codeblock } : {}),
    }
  }
  if (customResources.value) config.resources = { ...resourceUrls }
  emit('apply', config)
  appliedCode.value = codeSample.value
}

function appendToolbarItem(name: string) {
  const selected = selectedToolbarItems.value
  if (name !== '|' && selected.includes(name)) return
  selectedToolbarEntries.value.push(entry(name))
}

function removeToolbarItem(index: number) {
  selectedToolbarEntries.value.splice(index, 1)
}

function onToolbarDragEnd(event: DragEndEvent) {
  if (event.canceled || !isSortable(event.operation.source)) return
  const { initialIndex, index } = event.operation.source
  if (initialIndex === index) return
  const selected = selectedToolbarEntries.value
  const [moved] = selected.splice(initialIndex, 1)
  selected.splice(index, 0, moved)
}

function clearToolbarItems() {
  selectedToolbarEntries.value.splice(0)
}

function toggleHiddenItem(name: string) {
  if (!hiddenItems.value.delete(name)) hiddenItems.value.add(name)
}

function resetToolbarContext() {
  toolbarEntries[toolbarTarget.value] = runtimeToolbarDefaults[toolbarTarget.value].map(entry)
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
  hiddenItems.value = new Set(defaultHiddenItems)
  customResources.value = false
  Object.assign(resourceUrls, defaultResourceUrls)
  for (const context of toolbarContexts) toolbarEntries[context] = runtimeToolbarDefaults[context].map(entry)
  menuSearch.value = toolbarSearch.value = ''
  hiddenOnly.value = false
}

function setToolbarDefaults(defaults: Record<ToolbarContext, string[]>) {
  if (toolbarDefaultsLoaded.value) return
  for (const context of toolbarContexts) {
    runtimeToolbarDefaults[context] = defaults[context]
    toolbarEntries[context] = defaults[context].map(entry)
  }
  toolbarDefaultsLoaded.value = true
}

defineExpose({ setToolbarDefaults })
</script>

<template>
  <form class="config-panel settings" aria-label="配置调试" @submit.prevent="applyConfig">
    <div class="view-tabs" role="group" aria-label="配置类别">
      <button v-for="name in sections" :key="name" type="button" :aria-pressed="section === name"
        @click="section = name">{{ name }}</button>
    </div>

    <section v-show="section === '插入菜单'" class="settings-body" aria-label="插入菜单过滤">
      <div class="settings-tools">
        <input v-model="menuSearch" type="search" aria-label="搜索菜单项" placeholder="搜索菜单项或 API 名称" @keydown.enter.prevent />
        <button type="button" :aria-pressed="hiddenOnly" @click="hiddenOnly = !hiddenOnly">仅看隐藏 ({{ hiddenItems.size }})</button>
      </div>
      <div class="settings-scroll">
        <p class="config-hint">开启的项目会出现在编辑器的「＋」菜单中。</p>
        <p v-if="!observedGroups.length" role="status">正在读取菜单…</p>
        <p v-else-if="!menuGroups.length" role="status">{{ hiddenOnly && !hiddenItems.size ? '所有菜单项均已显示' : '未找到匹配的菜单项' }}</p>
        <div v-for="group in menuGroups" :key="group.label" class="menu-group">
          <h3>{{ group.label }}</h3>
          <div class="menu-items">
            <label v-for="item in group.items" :key="item.name" class="menu-option">
              <span>{{ item.label }}<code>{{ item.name }}</code></span>
              <input type="checkbox" role="switch" :checked="!hiddenItems.has(item.name)" @change="toggleHiddenItem(item.name)" />
            </label>
          </div>
        </div>
      </div>
    </section>

    <section v-show="section === '工具栏'" class="settings-body" aria-label="顶部工具栏">
      <div class="settings-tools" role="group" aria-label="工具栏选区">
        <button v-for="context in toolbarContexts" :key="context" type="button" :aria-pressed="toolbarTarget === context"
          @click="toolbarTarget = context">{{ context === 'default' ? '普通文本' : context === 'table' ? '表格' : '代码块' }}</button>
      </div>
      <div class="settings-scroll">
        <div class="settings-tools">
          <strong>已选 {{ selectedToolbarEntries.length }} 项</strong>
          <button type="button" @click="resetToolbarContext">还原本组</button>
          <button type="button" :disabled="!selectedToolbarEntries.length" @click="clearToolbarItems">清空本组</button>
        </div>
        <p class="config-hint">拖动手柄调整顺序，放不下的按钮会收进「…」菜单。</p>
        <DragDropProvider @dragEnd="onToolbarDragEnd">
          <div class="selected-items" role="list" aria-label="已选工具栏按钮，拖动手柄排序">
            <span v-if="!selectedToolbarEntries.length" class="config-hint">{{ !toolbarDefaultsLoaded ? '正在读取默认工具栏…' : toolbarTarget === 'default' ? '普通文本工具栏将不显示按钮' : '留空时沿用默认工具栏' }}</span>
            <SortableToolbarItem v-for="(item, index) in selectedToolbarEntries" :key="item.id"
              :id="item.id" :index="index" :name="item.name" @remove="removeToolbarItem(index)" />
          </div>
        </DragDropProvider>
        <div class="settings-tools">
          <input v-model="toolbarSearch" type="search" placeholder="搜索工具栏按钮或 API 名称" aria-label="搜索工具栏按钮" @keydown.enter.prevent />
          <button type="button" @click="appendToolbarItem('|')">＋ 分隔线</button>
        </div>
        <div class="palette-list">
          <span v-if="!toolbarNames.length">等待编辑器加载…</span>
          <span v-else-if="!filteredToolbarNames.length">未找到匹配的工具栏按钮</span>
          <button v-for="name in filteredToolbarNames" :key="name" type="button"
            :disabled="selectedToolbarItems.includes(name)" @click="appendToolbarItem(name)">
            {{ selectedToolbarItems.includes(name) ? '✓' : '＋' }} {{ toolbarLabel(name) }} <code>{{ name }}</code>
          </button>
        </div>
      </div>
    </section>

    <section v-show="section === '资源地址'" class="settings-body" aria-label="运行时资源地址">
      <label class="config-toggle"><input v-model="customResources" type="checkbox" /> 使用自托管资源</label>
      <div class="settings-scroll">
        <p class="config-hint">仅填写可信站点的 HTTP(S) 地址或站内路径。脚本将在编辑器和预览中执行。</p>
        <div class="resource-fields">
          <label v-for="field in resourceFields" :key="field.key">
            <span>{{ field.label }} <code>{{ field.key }}</code></span>
            <input v-if="customResources" v-model.trim="resourceUrls[field.key]" type="text" :aria-label="field.label + '地址'" spellcheck="false" />
            <input v-else :value="defaultResourceUrls[field.key]" readonly :aria-label="field.label + '默认地址'" />
          </label>
        </div>
      </div>
    </section>

    <section v-show="section === '配置代码'" class="settings-body" aria-label="配置代码">
      <div class="settings-tools">
        <strong>{{ isDirty ? '配置草稿' : '当前配置' }}</strong>
        <span role="status">{{ copyStatus }}</span>
        <button type="button" @click="copyCode">复制代码</button>
      </div>
      <pre class="settings-scroll">{{ codeSample }}</pre>
    </section>

    <footer>
      <p v-if="validationError || runtimeError" class="config-error" role="alert">{{ validationError || runtimeError }}</p>
      <div class="settings-tools">
        <span role="status" :class="{ dirty: isDirty }">{{ isDirty ? '尚未应用' : runtimeError ? '应用失败' : editorReady ? '已生效' : '加载中…' }}</span>
        <button type="button" @click="restoreDefaults">恢复默认</button>
        <button type="submit" :disabled="!!validationError || (!isDirty && !runtimeError)">{{ runtimeError && !isDirty ? '重试' : '应用配置' }}</button>
      </div>
    </footer>
  </form>
</template>
