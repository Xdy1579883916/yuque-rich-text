# @dy-kit/yuque-rich-text 📝

[![npm version][npm-version-src]][npm-version-href]
[![npm downloads][npm-downloads-src]][npm-downloads-href]
[![License][license-src]][license-href]

**@dy-kit/yuque-rich-text** 是语雀 Lake 富文本编辑器与预览的浏览器接入库，可用于 JavaScript、TypeScript 和各类前端框架。编辑器运行在 iframe 中，提供菜单、工具栏、上传和资源地址配置。

## 安装

```bash
pnpm add @dy-kit/yuque-rich-text
```

## 编辑与预览

准备两个 iframe，分别挂载编辑器和只读预览。`ready` 返回的实例可读取或更新内容；不用时调用 `destroy()`。

```ts
import { createScrollSync, createYuqueRichText, sanitizeRichTextHtml } from '@dy-kit/yuque-rich-text'
import type { LakeEditorInstance } from '@dy-kit/yuque-rich-text'

const editorFrame = document.querySelector<HTMLIFrameElement>('#editor')!
const viewerFrame = document.querySelector<HTMLIFrameElement>('#viewer')!
const scrollSync = createScrollSync()
let editor: LakeEditorInstance | null = null
let viewer: LakeEditorInstance | null = null
let latestLake = ''

const preview = createYuqueRichText(viewerFrame, {
  value: '<p>初始内容</p>',
  format: 'html',
  isview: true,
  onReady(instance) {
    viewer = instance
    scrollSync.bindViewer(instance)
    if (latestLake) instance.setValue(latestLake, 'lake')
  },
  onScroll: scrollSync.onViewerScroll,
})

const richText = createYuqueRichText(editorFrame, {
  value: '<p>初始内容</p>',
  format: 'html',
  onReady(instance) {
    editor = instance
    scrollSync.bindEditor(instance)
  },
  onChange(lake) {
    latestLake = lake
    viewer?.setValue(lake, 'lake')
    const html = sanitizeRichTextHtml(editor?.getContent('html') ?? '')
    console.log({ html, lake })
  },
  onScroll: scrollSync.onEditorScroll,
  onError: console.error,
})

// 关闭或重新开启双向同步滚动
scrollSync.setEnabled(false)
scrollSync.setEnabled(true)

// 卸载时：
// scrollSync.destroy()
// richText.destroy()
// preview.destroy()
```

`getContent` 支持 `'lake'`、`'html'`、`'markdown'` 和 `'description'`。调用 `editor.getContent('markdown')` 可读取当前文档的 Markdown 字符串，底层会向 Lake 传入 `{ includeMeta: true }`。`editor.getContent('description')` 返回 Lake 从正文开头提取的纯文本摘要。

`createScrollSync` 使用两侧的相对滚动进度同步位置，页面高度不同时也能对齐。可通过 `isEnabled()` 查询状态，`bindEditor(null)` 或 `bindViewer(null)` 解除实例绑定。编辑器实例还提供 `getContent`、`setContent`、`setValue`、`appendContent`、`isEmpty`、`wordCount`、`getScrollProgress` 和 `setScrollProgress` 等方法。

只用编辑器时可以省略预览和同步控制器。接入其他框架时，在挂载后调用 `createYuqueRichText(iframe, options)`，卸载时调用 `destroy()`；iframe DOM 节点由接入项目管理。

## 插入菜单与工具栏

`filterOption` 控制编辑器的 `/` 插入菜单和卡片选择菜单，接收 Lake 的菜单配置并返回新配置。未设置时，默认隐藏文件、视频和音频项。自定义回调会替换这项默认过滤，因此可自行决定保留哪些项。

`toolbar` 控制编辑器顶部工具栏。`default` 是普通文本选区，`table` 和 `codeblock` 分别是表格与代码块选区；未设置的选区保留 Lake 默认配置。数组按显示顺序填写 Lake 内置 `toolbarItems` 的名称，`'|'` 表示分隔线。无效名称会在编辑器初始化时通过 `onError` 和 `ready` 报错。只读预览不显示工具栏。

```ts
createYuqueRichText(editorFrame, {
  filterOption(config) {
    return {
      ...config,
      groups: config.groups
        .map((group) => ({
          ...group,
          items: group.items.filter((item) => !['file', 'localFile', 'video', 'audio'].includes(item.name)),
        }))
        .filter((group) => group.items.length > 0),
    }
  },
  toolbar: {
    default: ['undo', 'redo', '|', 'style', 'fontsize', 'bold', 'italic', 'link'],
    table: ['undo', 'redo', '|', 'bold', 'tableCellBgColor', 'tableMergeCell'],
  },
})
```

工具栏按钮名称来自当前加载的 Lake 运行时的 `toolbarItems`。这套配置通过 Lake 的 `ToolbarOptionHelper` 生成选区工具栏，不依赖截图中按钮的 DOM 结构；升级外部运行时后，应重新核对可用名称。配置在创建编辑器时生效，修改后需销毁并重新挂载实例。

## 上传与内容安全

通过 `upload.uploadImage` 和 `upload.uploadVideo` 提供应用自己的上传回调。回调接收 `{ data: File | string }`，返回 `{ url, size, filename }`。`toImageFile` 可将 iframe 中的 File 或图片 data URL 转换为主窗口 File。未提供回调时，文件上传会返回明确错误。

`sanitizeRichTextHtml` 可用于保存和显示前的 HTML 清洗。外部网页粘贴会自动清洗，并将长篇 `<pre>` 正文转成普通段落。应用仍应在服务端按自身规则校验持久化内容。

Playground 的本地上传演练使用 base64 图片地址。默认清洗仍会移除这类地址；若应用已生成可信的本地图片 URL，可调用 `sanitizeRichTextHtml(html, { allowedImageUrls: new Set([url]) })` 精确保留。正式保存时仍建议上传图片并替换为持久 URL，避免在正文中存储大块 base64 数据。

## 运行时资源地址

默认从外部地址加载 Lake、React、CodeMirror、图标脚本和样式。需要使用自己下载并部署的资源时，通过 `resources` 逐项覆盖。相对地址按宿主页面的 URL 解析，编辑器与预览应传入同一份配置。

```ts
import { createYuqueRichText, defaultResourceUrls } from '@dy-kit/yuque-rich-text'

const resources = {
  ...defaultResourceUrls,
  lakeCss: '/vendor/lake/doc.css',
  antdCss: '/vendor/antd/antd.css',
  react: '/vendor/react/react.production.min.js',
  reactDom: '/vendor/react/react-dom.production.min.js',
  codeMirror: '/vendor/lake/CodeMirror.js',
  kitchen: '/vendor/lake/kitchen.js',
  lake: '/vendor/lake/doc.umd.js',
}

createYuqueRichText(editorFrame, { resources })
createYuqueRichText(viewerFrame, { resources, isview: true })
```

仅需覆盖其中一项时可只传该项；其余继续使用默认地址。地址须为 HTTP(S) URL 或站点内相对路径。脚本加载顺序由核心库维持。Playground 的“配置调试”页可填写地址并查看实际加载结果。

iframe 使用 `srcdoc`，宿主页面的 CSP 需允许这些脚本和样式。当前 npm 包不内置 Lake 运行时。Lake 脚本或样式内部引用的其他资源仍由对应文件自身决定；若要完全离线部署，也需处理这些引用。

iframe 模板不加载 `tracert` 追踪脚本，并拦截 Lake 包内发往 `https://collect.alipay.com/yuyan/` 的监控上报；其他网络请求仍由浏览器及应用自己的上传回调正常处理。

## 来源与协议

本项目的接入方式参考 [Entity-Now/yuque-rich-text](https://github.com/Entity-Now/yuque-rich-text)，其 [MIT 授权说明](https://github.com/Entity-Now/yuque-rich-text#license) 保留为原始链接。Lake 运行时由外部地址加载，不随本 npm 包发布。

本包以 [MIT](./LICENSE) 协议发布。© 2026 [XiaDeYu](https://github.com/Xdy1579883916)。

<!-- Badges -->

[npm-version-src]: https://img.shields.io/npm/v/@dy-kit/yuque-rich-text?style=flat&colorA=080f12&colorB=1fa669
[npm-version-href]: https://npmjs.com/package/@dy-kit/yuque-rich-text
[npm-downloads-src]: https://img.shields.io/npm/dm/@dy-kit/yuque-rich-text?style=flat&colorA=080f12&colorB=1fa669
[npm-downloads-href]: https://npmjs.com/package/@dy-kit/yuque-rich-text
[license-src]: https://img.shields.io/badge/license-MIT-1fa669?style=flat&colorA=080f12
[license-href]: ./LICENSE
