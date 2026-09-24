<script setup lang="ts">
import { ref, shallowRef } from 'vue'
import type { YuqueRichTextConfig } from '@dy-kit/yuque-rich-text'
import AdvancedTab from './demos/AdvancedTab.vue'
import ConfigTab from './demos/ConfigTab.vue'
import EditorTab from './demos/EditorTab.vue'
import VueDemo from './demos/VueDemo.vue'
import { sampleHtml } from './sample'

type DemoEditorConfig = Pick<YuqueRichTextConfig, 'filterOption' | 'toolbar' | 'resources'>
type ToolbarContext = 'default' | 'table' | 'codeblock'
type PlaygroundTab = 'editor' | 'config' | 'advanced'

const activeTab = ref<PlaygroundTab>('editor')
const currentHtml = ref(sampleHtml)
const editorConfig = shallowRef<DemoEditorConfig>({})
const toolbarNames = ref<string[]>([])
const observedGroups = ref<Array<{ label: string; items: Array<{ name: string; label: string }> }>>([])
const runtimeError = ref('')
const editorReady = ref(false)
const inspection = ref('点击按钮读取右侧编辑器状态。')
const instanceHtml = ref('')
const configTab = ref<InstanceType<typeof ConfigTab> | null>(null)
const demo = ref<InstanceType<typeof VueDemo> | null>(null)

function applyConfig(config: DemoEditorConfig) {
  runtimeError.value = ''
  editorReady.value = false
  editorConfig.value = config
}

function onToolbarDefaults(defaults: Record<ToolbarContext, string[]>) {
  configTab.value?.setToolbarDefaults(defaults)
}

function inspectEditor() {
  inspection.value = `字数：${demo.value?.wordCount() ?? 0}；内容${demo.value?.isEmpty() ? '为空' : '非空'}`
}

function readEditorHtml() {
  instanceHtml.value = demo.value?.getContent('text/html') ?? ''
}
</script>

<template>
  <main class="page">
    <header class="topbar page-header">
      <h1>yuque-rich-text</h1>
      <p class="subtitle">Vue 接入演练</p>
    </header>

    <nav class="workspace-tabs" aria-label="演练视图">
      <button type="button" :class="{ active: activeTab === 'editor' }" :aria-pressed="activeTab === 'editor'" @click="activeTab = 'editor'">编辑与预览</button>
      <button type="button" :class="{ active: activeTab === 'config' }" :aria-pressed="activeTab === 'config'" @click="activeTab = 'config'">配置调试</button>
      <button type="button" :class="{ active: activeTab === 'advanced' }" :aria-pressed="activeTab === 'advanced'" @click="activeTab = 'advanced'">完整 Vue 接入</button>
    </nav>

    <EditorTab v-show="activeTab === 'editor'" />
    <div class="workspace" :class="{ 'config-mode': activeTab !== 'editor', 'advanced-mode': activeTab === 'advanced' }">
      <ConfigTab ref="configTab" v-show="activeTab === 'config'"
        :toolbar-names="toolbarNames" :observed-groups="observedGroups"
        :runtime-error="runtimeError" :editor-ready="editorReady" @apply="applyConfig" />
      <AdvancedTab v-show="activeTab === 'advanced'" :html="currentHtml" :inspection="inspection" :instance-html="instanceHtml"
        @replace="currentHtml = $event" @append="demo?.appendContent($event)" @inspect="inspectEditor" @read-html="readEditorHtml" />
      <section class="demo-stage" aria-label="Vue 编辑器与预览">
        <VueDemo ref="demo" v-model="currentHtml" :editor-config="editorConfig" :inspect-menu="activeTab === 'config'" :advanced-mode="activeTab === 'advanced'"
          @toolbar-items="toolbarNames = $event; runtimeError = ''; editorReady = true"
          @toolbar-defaults="onToolbarDefaults" @menu-groups="observedGroups = $event"
          @demo-error="runtimeError = $event; editorReady = false" />
      </section>
    </div>
  </main>
</template>
