// 编辑器与预览共用 Lake 运行时资源，各自维护独立的 iframe 布局。
export interface LakeResourceUrls {
  lakeCss: string
  antdCss: string
  react: string
  reactDom: string
  codeMirror: string
  kitchen: string
  lake: string
}

export const defaultResourceUrls: Readonly<LakeResourceUrls> = {
  lakeCss: 'https://gw.alipayobjects.com/render/p/yuyan_npm/@alipay_lakex-doc/1.71.0/umd/doc.css',
  antdCss: 'https://gw.alipayobjects.com/os/lib/antd/4.24.13/dist/antd.css',
  react: 'https://unpkg.com/react@18.2.0/umd/react.production.min.js',
  reactDom: 'https://unpkg.com/react-dom@18.2.0/umd/react-dom.production.min.js',
  codeMirror: 'https://gw.alipayobjects.com/render/p/yuyan_v/180020010000005484/7.1.4/CodeMirror.js',
  kitchen: 'https://mdn.alipayobjects.com/design_kitchencore/afts/file/ANSZQ7GHQPMAAAAAAAAAAAAADhulAQBr',
  lake: 'https://gw.alipayobjects.com/render/p/yuyan_npm/@alipay_lakex-doc/1.71.0/umd/doc.umd.js',
}

export type LakeResourceConfig = Partial<LakeResourceUrls>

function resourceUrl(key: keyof LakeResourceUrls, configured: LakeResourceConfig): string {
  const input = configured[key] ?? defaultResourceUrls[key]
  if (!input.trim()) throw new Error(`资源地址不能为空：${key}`)
  let url: URL
  try { url = new URL(input, document.baseURI) }
  catch { throw new Error(`无效的资源地址：${key}`) }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error(`资源地址仅支持 HTTP(S)：${key}`)
  return url.href.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
}

function resourceStyles(urls: LakeResourceConfig) {
  return `
  <link rel="stylesheet" href="${resourceUrl('lakeCss', urls)}">
  <link rel="stylesheet" href="${resourceUrl('antdCss', urls)}">`
}

const runtimePrelude = `
  <script>
    // Lake appends query parameters to image URLs, which makes base64 data URLs invalid.
    (() => {
      const normalizeImageUrl = (value) => {
        if (typeof value !== 'string' || !value.startsWith('data:image/') || !value.includes(';base64,')) return value
        const query = value.indexOf('?', value.indexOf(';base64,') + 8)
        return query < 0 ? value : value.slice(0, query) + '#'
      }
      const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')
      if (src?.set) Object.defineProperty(HTMLImageElement.prototype, 'src', {
        ...src,
        set(value) { src.set.call(this, normalizeImageUrl(value)) },
      })
      const setAttribute = Element.prototype.setAttribute
      Element.prototype.setAttribute = function (name, value) {
        return setAttribute.call(this, name, this instanceof HTMLImageElement && name.toLowerCase() === 'src' ? normalizeImageUrl(value) : value)
      }
    })();
    // Lake 运行时会向此地址发送与编辑功能无关的监控事件。
    (() => {
      const isMonitor = (input) => {
        try {
          const url = new URL(typeof input === 'string' ? input : input.url, location.href)
          return url.origin === 'https://collect.alipay.com' && url.pathname === '/yuyan/'
        } catch { return false }
      }
      const sendBeacon = navigator.sendBeacon?.bind(navigator)
      if (sendBeacon) navigator.sendBeacon = (url, data) => isMonitor(url) ? true : sendBeacon(url, data)
      const fetchRequest = window.fetch.bind(window)
      window.fetch = (input, init) => isMonitor(input)
        ? Promise.resolve(new Response(null, { status: 204 }))
        : fetchRequest(input, init)
    })()
  </script>`

function resourceScripts(urls: LakeResourceConfig) {
  return `${runtimePrelude}
  <script crossorigin src="${resourceUrl('react', urls)}"></script>
  <script crossorigin src="${resourceUrl('reactDom', urls)}"></script>
  <script src="${resourceUrl('codeMirror', urls)}"></script>
  <script src="${resourceUrl('kitchen', urls)}"></script>
  <script src="${resourceUrl('lake', urls)}"></script>`
}

function frameHtml(content: string, styles: string, urls: LakeResourceConfig) {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  ${resourceStyles(urls)}
  <style>${styles}</style>
</head>
<body>
  ${content}
  ${resourceScripts(urls)}
</body>
</html>`
}

export const lakeEditorFrameHtml = (urls: LakeResourceConfig = {}) => frameHtml(
  `
  <div class="toolbar-container"><div id="toolbar"></div><div id="child"></div></div>
  <div id="root"></div>`,
  `
  html, body { width: 100%; height: 100%; margin: 0; }
  body { display: flex; flex-direction: column; overflow: hidden; -webkit-font-smoothing: antialiased; }
  .toolbar-container { display: none; }
  #toolbar, #root { flex: 1; }
  #root { overflow: hidden; }
  #child { display: flex; align-items: center; padding: 0 16px; }
  .ne-editor { display: flex; flex-direction: column; }
  .ne-layout-mode-fixed .ne-editor-body, .ne-layout-mode-adapt .ne-editor-body {
    flex: 1 1 0; min-height: 0; height: auto;
  }
  .ne-layout-mode-fixed .ne-editor-wrap, .ne-layout-mode-adapt .ne-editor-wrap {
    height: 100%; min-height: 0;
  }
  .ne-layout-mode-fixed .ne-editor-wrap { padding: 16px 16px 0; }
  .ne-layout-mode-fixed .ne-engine, .ne-layout-mode-adapt .ne-engine { min-height: calc(100cqh - 1px); padding: 16px 24px 0; }
  .ne-layout-mode-fixed .ne-editor-wrap-content,
  .ne-layout-mode-adapt .ne-editor-wrap-content,
  .ne-layout-mode-fixed .ne-editor-outer-wrap-box,
  .ne-layout-mode-adapt .ne-editor-outer-wrap-box { min-width: 317px; }
  .ne-editor-wrap { container-type: size; overscroll-behavior: contain; }
`, urls,
)

export const lakeViewerFrameHtml = (urls: LakeResourceConfig = {}) => frameHtml(
  '<div id="root"></div>',
  `
  html, body { width: 100%; min-height: 100%; margin: 0; }
  body { overflow-x: hidden; overflow-y: auto; -webkit-font-smoothing: antialiased; }
  #root { min-height: 100%; overflow: visible; padding: 16px 24px 0; }
  .ne-viewer, .ne-viewer-body { width: 100%; max-width: 100%; }
  .ne-viewer-body { overflow-wrap: anywhere; }
  .ne-viewer-body img, .ne-viewer-body table { max-width: 100%; }
`, urls,
)
