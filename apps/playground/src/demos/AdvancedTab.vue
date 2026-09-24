<script setup lang="ts">
import { ref, watch } from 'vue'
import wrapperSource from '../components/YuqueEditor.vue?raw'
import usageSource from './advanced-usage.txt?raw'

const props = defineProps<{ html: string; inspection: string; instanceHtml: string }>()
const emit = defineEmits<{
  replace: [html: string]
  append: [html: string]
  inspect: []
  'read-html': []
}>()
const externalHtml = ref(props.html)
const copyStatus = ref('')

watch(() => props.html, (value) => {
  if (externalHtml.value === value) return
  externalHtml.value = value
})

async function copy(value: string) {
  try {
    await navigator.clipboard.writeText(value)
    copyStatus.value = '已复制代码'
  } catch {
    copyStatus.value = '复制失败，请手动选择代码'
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
          <button type="button" @click="emit('read-html')">获取 HTML</button>
        </div>
        <p class="config-hint" role="status">{{ inspection }}</p>
        <template v-if="instanceHtml">
          <textarea :value="instanceHtml" aria-label="编辑器实例返回的 HTML" readonly spellcheck="false"></textarea>
          <button type="button" @click="copy(instanceHtml)">复制 HTML</button>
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
