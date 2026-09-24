import DOMPurify from 'dompurify'

const ALLOWED_TAGS = [
  'a',
  'blockquote',
  'br',
  'code',
  'div',
  'em',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'hr',
  'img',
  'li',
  'ol',
  'p',
  'pre',
  's',
  'span',
  'strong',
  'sub',
  'sup',
  'table',
  'tbody',
  'td',
  'th',
  'thead',
  'tr',
  'u',
  'ul',
]

const SAFE_COLOR = /^(?:#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\))$/i
const SAFE_LENGTH = /^(?:0|\d{1,3}(?:\.\d{1,2})?(?:px|em|rem|%))$/i
const SAFE_ALIGN = /^(?:left|center|right|justify)$/i
const SAFE_FONT =
  /^(?:Arial|Georgia|Helvetica|Times New Roman|Courier New|PingFang SC|Microsoft YaHei|SimSun|Noto Sans CJK SC|sans-serif|serif|monospace)(?:,\s*(?:Arial|Georgia|Helvetica|Times New Roman|Courier New|PingFang SC|Microsoft YaHei|SimSun|Noto Sans CJK SC|sans-serif|serif|monospace))*$/i
const SAFE_LINE_HEIGHT = /^(?:\d{1,2}(?:\.\d{1,2})?|\d{1,3}(?:\.\d{1,2})?(?:px|em|rem|%))$/i

function safeUrl(value: string, protocols: string[]) {
  try {
    return protocols.includes(new URL(value).protocol)
  } catch {
    return false
  }
}

function cleanStyles(element: HTMLElement) {
  const original = element.style
  const allowed: string[] = []
  for (const property of [
    'color',
    'background-color',
    'font-size',
    'font-family',
    'text-align',
    'line-height',
    'padding-left',
    'margin-left',
  ]) {
    const value = original.getPropertyValue(property).trim()
    if (!value) continue
    const valid =
      property === 'color' || property === 'background-color'
        ? SAFE_COLOR.test(value)
        : property === 'font-family'
          ? SAFE_FONT.test(value.replace(/["']/g, ''))
          : property === 'text-align'
            ? SAFE_ALIGN.test(value)
            : property === 'line-height'
              ? SAFE_LINE_HEIGHT.test(value)
              : SAFE_LENGTH.test(value)
    if (valid) allowed.push(`${property}: ${value}`)
  }
  if (allowed.length) element.setAttribute('style', allowed.join('; '))
  else element.removeAttribute('style')
}

export interface SanitizeRichTextOptions {
  /** Exact local blob or data image URLs produced by a trusted upload callback. */
  allowedImageUrls?: ReadonlySet<string>
}

export function sanitizeRichTextHtml(content: string, options: SanitizeRichTextOptions = {}) {
  // DOMPurify drops width/height on data images. Preserve only validated dimensions
  // from the corresponding source image after the markup and URL have been cleaned.
  const source = document.createElement('template')
  source.innerHTML = content
  const dimensions = new Map<string, Array<{ width: string | null; height: string | null }>>()
  source.content.querySelectorAll('img[src]').forEach((image) => {
    const src = image.getAttribute('src')!
    const matches = dimensions.get(src) ?? []
    matches.push({ width: image.getAttribute('width'), height: image.getAttribute('height') })
    dimensions.set(src, matches)
  })
  const html = DOMPurify.sanitize(content, {
    ALLOWED_ATTR: [
      'alt',
      'colspan',
      'href',
      'height',
      'rel',
      'rowspan',
      'src',
      'style',
      'target',
      'title',
      'width',
    ],
    ALLOWED_TAGS,
    ALLOW_DATA_ATTR: false,
    ...(options.allowedImageUrls?.size
      ? { ALLOWED_URI_REGEXP: /^(?:https?:|mailto:|tel:|blob:|data:image\/)/i }
      : {}),
  })
  const container = document.createElement('div')
  container.innerHTML = html
  container.querySelectorAll<HTMLElement>('*').forEach((element) => {
    cleanStyles(element)
    if (element.tagName === 'A') {
      const href = element.getAttribute('href')
      if (href && !safeUrl(href, ['http:', 'https:', 'mailto:', 'tel:']))
        element.removeAttribute('href')
      if (element.getAttribute('target') === '_blank')
        element.setAttribute('rel', 'noopener noreferrer')
      else element.removeAttribute('target')
    }
    if (element.tagName === 'IMG') {
      const src = element.getAttribute('src')
      if (!src || !(safeUrl(src, ['http:', 'https:']) || ((src.startsWith('blob:') || src.startsWith('data:image/')) && options.allowedImageUrls?.has(src))))
        element.remove()
      else {
        const size = dimensions.get(src)?.shift()
        if (size?.width) element.setAttribute('width', size.width)
        if (size?.height) element.setAttribute('height', size.height)
      }
    }
    for (const name of ['colspan', 'rowspan', 'width', 'height']) {
      const value = element.getAttribute(name)
      if (!value) continue
      if (element.tagName === 'IMG' && (name === 'width' || name === 'height')) {
        const size = Number(value)
        if (Number.isFinite(size) && size > 0 && size <= 10000) element.setAttribute(name, String(Math.round(size)))
        else element.removeAttribute(name)
      } else if (!/^\d{1,4}$/.test(value) || Number(value) > 1200) element.removeAttribute(name)
    }
  })
  return container.innerHTML
}
