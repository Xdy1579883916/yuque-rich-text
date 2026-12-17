<script setup lang="ts">
import { ref, watch } from 'vue'
import type { ContentType, YuqueEditorRef } from '@dy-kit/yuque-rich-text'
import wrapperSource from '../components/YuqueEditor.vue?raw'
import usageSource from './advanced-usage.txt?raw'

const props = defineProps<{ html: string; inspection: string; getContent?: YuqueEditorRef['getContent'] }>()
const emit = defineEmits<{
  replace: [html: string]
  append: [html: string]
  inspect: []
}>()
const externalHtml = ref(props.html)
const copyStatus = ref('')
const formats: Record<ContentType, string> = { html: 'HTML', markdown: 'Markdown', lake: 'Lake', description: '摘要' }
const result = ref<{ type: ContentType; value: string }>()
const readError = ref('')

function readContent(type: ContentType) {
  if (!props.getContent) return
  copyStatus.value = ''
  readError.value = ''
  try {
    result.value = { type, value: props.getContent(type) }
  } catch (error) {
    result.value = undefined
    readError.value = `读取${formats[type]}失败：${error instanceof Error ? error.message : String(error)}`
  }
}

watch(() => props.html, (value) => {
  if (externalHtml.value === value) return
  externalHtml.value = value
})

async function copy(value: string) {
  try {
    await navigator.clipboard.writeText(value)
    copyStatus.value = '已复制'
  } catch {
    copyStatus.value = '复制失败，请手动选择内容'
  }
}
</script>

<template>
  <section class="config-panel advanced-panel" aria-label="完整 Vue 接入演练">
    <div class="config-intro">
      <h2>完整 Vue 接入</h2>
      <p>演练受控内容、实例命令、上传与保存；右侧使用同一个可复制组件。</p>
    </div>
    <div class="config-form">
      <section class="config-section">
        <strong>从外部更新正文</strong>
        <textarea v-model="externalHtml" aria-label="外部 HTML" spellcheck="false"></textarea>
        <button type="button" @click="emit('replace', externalHtml)">写入编辑器与预览</button>
        <p class="config-hint">通过 Vue 的响应式数据传入组件，模拟接口回填或草稿切换。</p>
      </section>
      <section class="config-section">
        <strong>调用编辑器实例</strong>
        <div class="advanced-actions">
          <button type="button" @click="emit('append', '<h2>通过实例插入的标题</h2>')">插入标题</button>
          <button type="button" @click="emit('append', '<p><strong>实例命令</strong>插入的段落。</p>')">插入段落</button>
          <button type="button" @click="emit('inspect')">读取字数与空状态</button>
        </div>
        <p class="config-hint" role="status">{{ inspection }}</p>
      </section>
      <section class="config-section">
        <strong>读取编辑器内容</strong>
        <div class="advanced-actions">
          <button v-for="(label, type) in formats" :key="type" type="button" :disabled="!getContent"
            @click="readContent(type)">获取 {{ label }}</button>
        </div>
        <p v-if="readError" role="alert">{{ readError }}</p>
        <template v-if="result">
          <code>getContent('{{ result.type }}')</code>
          <textarea :value="result.value" :aria-label="`编辑器返回的${formats[result.type]}`" placeholder="内容为空" readonly spellcheck="false"></textarea>
          <button type="button" :disabled="!result.value" @click="copy(result.value)">复制 {{ formats[result.type] }}</button>
        </template>
      </section>
      <section class="config-section">
        <strong>复制到项目</strong>
        <p class="config-hint">先复制 Vue 封装组件，再参考接入示例。示例中的上传地址请替换成项目接口。</p>
        <div class="advanced-actions">
          <button type="button" @click="copy(wrapperSource)">复制 YuqueEditor.vue</button>
          <button type="button" @click="copy(usageSource)">复制接入示例</button>
        </div>
        <span role="status">{{ copyStatus }}</span>
        <details class="inspector-details code-details"><summary>查看 Vue 封装组件</summary><pre>{{ wrapperSource }}</pre></details>
        <details class="inspector-details code-details"><summary>查看接入示例</summary><pre>{{ usageSource }}</pre></details>
      </section>
    </div>
  </section>
</template>
