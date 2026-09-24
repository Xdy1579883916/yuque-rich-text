import { describe, expect, it } from 'vite-plus/test'
import { prepareExternalPasteHtml } from './paste'

describe('外部 HTML 粘贴', () => {
  it('清除脚本和事件属性，并将长篇 pre 转为段落', () => {
    const longText = '一段协议正文。'.repeat(90)
    const result = prepareExternalPasteHtml(`<pre>${longText}\n1. 第二条</pre><script>alert(1)</script><p onclick="alert(1)">尾段</p>`)
    expect(result).not.toContain('<pre')
    expect(result).not.toContain('<script')
    expect(result).not.toContain('onclick')
    expect(result).toContain(`<p>${longText}</p><p>1. 第二条</p>`)
    expect(result).toContain('<p>尾段</p>')
  })

  it('保留短代码片段', () => {
    expect(prepareExternalPasteHtml('<pre><code>const answer = 42</code></pre>'))
      .toBe('<pre><code>const answer = 42</code></pre>')
  })
})
