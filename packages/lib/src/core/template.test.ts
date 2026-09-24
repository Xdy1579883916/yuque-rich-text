import { describe, expect, it } from 'vite-plus/test'
import { lakeEditorFrameHtml, lakeViewerFrameHtml } from './template'

describe('Lake 运行时资源', () => {
  it('允许编辑器和预览分别使用自托管地址，并保留未覆盖的默认资源', () => {
    const resources = { react: '/assets/react.js', lakeCss: 'https://static.example.com/lake.css?a=1&b=2' }
    const editor = lakeEditorFrameHtml(resources)
    const viewer = lakeViewerFrameHtml(resources)
    for (const html of [editor, viewer]) {
      expect(html).toContain(`src="${new URL('/assets/react.js', document.baseURI).href}"`)
      expect(html).toContain('href="https://static.example.com/lake.css?a=1&amp;b=2"')
      expect(html).toContain('react-dom@18.2.0')
    }
  })

  it('拒绝不能作为脚本或样式地址的协议', () => {
    expect(() => lakeEditorFrameHtml({ lake: 'javascript:alert(1)' })).toThrow('仅支持 HTTP(S)')
    expect(() => lakeViewerFrameHtml({ react: 'data:text/javascript,alert(1)' })).toThrow('仅支持 HTTP(S)')
  })
})
