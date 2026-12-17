<script setup lang="ts">
import { ref, shallowRef } from 'vue'
import type { YuqueRichTextConfig } from '@dy-kit/yuque-rich-text'
import AdvancedTab from './demos/AdvancedTab.vue'
import ConfigTab from './demos/ConfigTab.vue'
import EditorDemo from './demos/EditorDemo.vue'
import { sampleHtml } from './sample'

type DemoEditorConfig = Pick<YuqueRichTextConfig, 'filterOption' | 'toolbar' | 'resources'>
type ToolbarContext = 'default' | 'table' | 'codeblock'
const tabs = { editor: '编辑与预览', config: '配置调试', advanced: '接入示例' }
type PlaygroundTab = keyof typeof tabs

const frameworks = ['Vue', 'React'] as const
const framework = ref<typeof frameworks[number]>('Vue')
const activeTab = ref<PlaygroundTab>('editor')
const showOutput = ref(false)
function openTab(tab: PlaygroundTab) {
  showOutput.value = false
  activeTab.value = tab
}
const currentHtml = ref(sampleHtml)
const editorConfig = shallowRef<DemoEditorConfig>({})
const toolbarNames = ref<string[]>([])
const observedGroups = ref<Array<{ label: string; items: Array<{ name: string; label: string }> }>>([])
const runtimeError = ref('')
const editorReady = ref(false)
const inspection = ref('点击按钮读取右侧编辑器状态。')
const configTab = ref<InstanceType<typeof ConfigTab> | null>(null)
const demo = ref<InstanceType<typeof EditorDemo> | null>(null)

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
</script>

<template>
  <main class="page" :class="{ 'show-output': showOutput }">
    <header class="topbar">
      <h1>
        <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
          <rect width="32" height="32" rx="9" fill="currentColor"/>
          <path d="M6 9h12l-4 5H9zm5 8L22 6h5l-8 13-7 6z" fill="white"/>
          <path d="M18 24h7l-3-5z" fill="#89ecd5"/>
        </svg>
        yuque-rich-text
      </h1>
      <nav class="workspace-tabs" aria-label="演练视图">
        <button v-for="(label, tab) in tabs" :key="tab" type="button" :aria-pressed="activeTab === tab" @click="openTab(tab)">{{ label }}</button>
      </nav>
      <div class="view-tabs frameworks" role="group" aria-label="接入方式">
        <button v-for="name in frameworks" :key="name" type="button" :aria-pressed="framework === name" @click="framework = name">{{ name }}</button>
      </div>
      <a href="https://github.com/Xdy1579883916/yuque-rich-text" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
    </header>
    <div v-if="activeTab === 'editor'" class="mobile-switch view-tabs" role="group" aria-label="切换工作区">
      <button type="button" :aria-pressed="!showOutput" @click="showOutput = false">编辑</button>
      <button type="button" :aria-pressed="showOutput" @click="showOutput = true">输出</button>
    </div>
    <div class="workspace" :class="{ 'config-mode': activeTab !== 'editor', 'advanced-mode': activeTab === 'advanced' }">
      <ConfigTab ref="configTab" v-show="activeTab === 'config'"
        :toolbar-names="toolbarNames" :observed-groups="observedGroups"
        :runtime-error="runtimeError" :editor-ready="editorReady" @apply="applyConfig" />
      <AdvancedTab :framework="framework" v-show="activeTab === 'advanced'" :html="currentHtml" :inspection="inspection" :get-content="editorReady ? demo?.getContent : undefined"
        @replace="currentHtml = $event" @append="demo?.appendContent($event)" @inspect="inspectEditor" />
      <section class="demo-stage" aria-label="编辑器与预览">
        <EditorDemo :framework="framework" @loading="editorReady = false" ref="demo" v-model="currentHtml" :editor-config="editorConfig" :inspect-menu="activeTab === 'config'" :advanced-mode="activeTab === 'advanced'"
          @toolbar-items="toolbarNames = $event; runtimeError = ''; editorReady = true"
          @toolbar-defaults="onToolbarDefaults" @menu-groups="observedGroups = $event"
          @demo-error="runtimeError = $event; editorReady = false" />
      </section>
    </div>
  </main>
</template>
