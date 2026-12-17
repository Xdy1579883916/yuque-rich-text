# @dy-kit/yuque-rich-text 📝

[![npm version][npm-version-src]][npm-version-href]
[![npm downloads][npm-downloads-src]][npm-downloads-href]
[![License][license-src]][license-href]

语雀 Lake 富文本核心库，提供与前端技术栈无关的浏览器 API。项目使用 pnpm workspace：`packages/lib` 是唯一对外发布的包，`apps/playground` 使用 Vue 和 React 接入核心包，用于编辑、预览、同步滚动及配置演练。

| 目录 | 用途 |
| --- | --- |
| `packages/lib` | 富文本核心包 `@dy-kit/yuque-rich-text` |
| `apps/playground` | Vue、React 接入示例与配置演练 |

## 开发

要求 Node.js 22.18+（或 24.11+、26+）和 pnpm 11。构建工具使用 Vite+。

```bash
pnpm install
pnpm dev
```

打开 <http://127.0.0.1:5173>，在顶部切换 Vue 和 React。两种实现共用正文、配置和输出格式。切换框架会重新挂载编辑器，光标位置和撤销记录会重置。

- **编辑与预览** 支持双向同步滚动，可实时查看和复制 HTML、Markdown、Lake 或纯文本摘要。窄屏下可切换编辑和输出视图。
- **配置调试** 可按分组、中文名或 API 名搜索插入菜单，筛选隐藏项，分别调整普通文本、表格和代码块的工具栏，也可设置资源地址。“配置代码”显示可复制的草稿。“恢复默认”会重置草稿，点击“应用配置”后生效。
- **接入示例** 支持回填 HTML、调用编辑器实例和本地 Base64 图片上传。可以复制当前框架的组件与调用示例，实际上传和保存需接入项目接口。

[Vue 组件](apps/playground/src/components/YuqueEditor.vue) 通过 `v-model` 同步 HTML。[React 组件](apps/playground/src/components/YuqueEditor.tsx) 使用 `value` 和 `onChange`，通过 `onReady` 获取编辑器实例。React 示例应保持 `config` 引用稳定，避免每次输入都重建编辑器。两个组件均可独立使用，核心包不依赖 Vue 或 React。

```bash
pnpm test       # 核心包测试
pnpm typecheck  # 核心包及 Playground 类型检查
pnpm build      # 构建核心包及 Playground
pnpm tarball    # 生成核心包安装包
```

其他项目只需安装 `@dy-kit/yuque-rich-text`，准备一个 iframe，并调用 `createYuqueRichText`。双向同步滚动使用 `createScrollSync`。完整示例见 [核心包文档](packages/lib/README.md)。

Lake 运行时及相关资源默认从外部地址加载，可通过 `resources` 覆盖为自己部署的地址。

## 来源与协议

接入实现参考 [Entity-Now/yuque-rich-text](https://github.com/Entity-Now/yuque-rich-text)，其 [MIT 授权说明](https://github.com/Entity-Now/yuque-rich-text#license) 保留为原始链接。Lake 运行时不随本 npm 包发布。

本项目以 [MIT](LICENSE) 协议发布。© 2026 [XiaDeYu](https://github.com/Xdy1579883916)。

<!-- Badges -->

[npm-version-src]: https://img.shields.io/npm/v/@dy-kit/yuque-rich-text?style=flat&colorA=080f12&colorB=1fa669
[npm-version-href]: https://npmjs.com/package/@dy-kit/yuque-rich-text
[npm-downloads-src]: https://img.shields.io/npm/dm/@dy-kit/yuque-rich-text?style=flat&colorA=080f12&colorB=1fa669
[npm-downloads-href]: https://npmjs.com/package/@dy-kit/yuque-rich-text
[license-src]: https://img.shields.io/badge/license-MIT-1fa669?style=flat&colorA=080f12
[license-href]: LICENSE
