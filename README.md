# @dy-kit/yuque-rich-text 📝

[![npm version][npm-version-src]][npm-version-href]
[![npm downloads][npm-downloads-src]][npm-downloads-href]
[![License][license-src]][license-href]

语雀 Lake 富文本核心库，提供与前端技术栈无关的浏览器 API。项目使用 pnpm workspace：`packages/lib` 是唯一对外发布的包，`apps/playground` 使用 Vue 接入核心包，用于编辑、预览、同步滚动及配置演练。

| 目录 | 用途 |
| --- | --- |
| `packages/lib` | 富文本核心包 `@dy-kit/yuque-rich-text` |
| `apps/playground` | Vue 接入示例与配置演练 |

## 开发

要求 Node.js 22.18+（或 24.11+、26+）和 pnpm 11。构建工具使用 Vite+。

```bash
pnpm install
pnpm dev
```

Playground 默认打开 <http://127.0.0.1:5173>，通过 Vue 接入核心包，提供三个演练标签页：

- “编辑与预览”：编辑正文、实时预览和双向同步滚动。
- “配置调试”：预加载插入菜单分组并在控制台打印原始 `config.groups`，菜单项显示运行时中文名称及 API 名称；工具栏初始顺序从 Lake 运行时读取，可点选添加、搜索并用 dnd-kit/sortable 拖动排序，也可配置自托管的脚本与样式地址。应用配置时保留正文。
- “完整 Vue 接入”：演练外部响应式数据回填、实例命令、字数读取和本地 base64 图片上传，并提供可复制的 Vue 封装组件及正式上传、保存接入示例。

三个标签页的内容分别放在 `apps/playground/src/demos/` 下，正文和已应用配置由父组件的 Vue 响应式数据共享。可复用封装位于 [`apps/playground/src/components/YuqueEditor.vue`](apps/playground/src/components/YuqueEditor.vue)，只依赖 Vue 与核心包，支持 `v-model`、配置、只读模式和实例方法。Vue 依赖仅用于 Playground，核心包不依赖 Vue。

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
