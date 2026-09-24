import { sanitizeRichTextHtml } from './sanitize'

export function prepareExternalPasteHtml(html: string): string {
  const container = document.createElement('div')
  container.innerHTML = sanitizeRichTextHtml(html)

  for (const pre of container.querySelectorAll('pre')) {
    const text = pre.textContent || ''
    const lines = text.replace(/\r\n?/g, '\n').split('\n')
    if (text.length <= 500 && lines.length <= 12) continue

    const paragraphs = document.createDocumentFragment()
    for (const line of lines) {
      const value = line.trim()
      if (!value) continue
      const paragraph = document.createElement('p')
      paragraph.textContent = value
      paragraphs.append(paragraph)
    }
    pre.replaceWith(paragraphs)
  }

  return container.innerHTML
}
