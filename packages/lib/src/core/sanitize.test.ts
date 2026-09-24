import { describe, expect, it } from 'vite-plus/test'
import { sanitizeRichTextHtml } from './sanitize'

describe('HTML 清洗', () => {
  it('拒绝危险链接、事件属性和图片协议', () => {
    const result = sanitizeRichTextHtml('<a href="javascript:alert(1)" onclick="alert(1)">点击</a><img src="data:image/png;base64,AA"><script>alert(1)</script>')
    expect(result).toBe('<a>点击</a>')
  })

  it('保留安全链接并补齐新窗口关系属性', () => {
    expect(sanitizeRichTextHtml('<a href="https://example.com" target="_blank">链接</a>'))
      .toBe('<a href="https://example.com" target="_blank" rel="noopener noreferrer">链接</a>')
  })

  it('仅保留明确登记的本地 blob 与 base64 图片', () => {
    const trusted = 'blob:http://127.0.0.1:5174/trusted'
    const untrusted = 'blob:http://127.0.0.1:5174/untrusted'
    const data = 'data:image/png;base64,AA'
    const html = `<img src="${trusted}"><img src="${untrusted}"><img src="${data}"><a href="${trusted}">链接</a>`
    expect(sanitizeRichTextHtml(html, { allowedImageUrls: new Set([trusted, data]) }))
      .toBe(`<img src="${trusted}"><img src="${data}"><a>链接</a>`)
  })

  it('保留图片缩放后的宽度并取整', () => {
    expect(sanitizeRichTextHtml('<img src="https://example.com/a.png" width="100.6667" height="2514">'))
      .toBe('<img src="https://example.com/a.png" width="101" height="2514">')
    const data = 'data:image/png;base64,AA#'
    expect(sanitizeRichTextHtml(`<img src="${data}" width="100.6667">`, { allowedImageUrls: new Set([data]) }))
      .toBe(`<img src="${data}" width="101">`)
  })
})
