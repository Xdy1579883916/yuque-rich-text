import type { UploadParams, UploadResult } from './types'

export function toPastedImageResult(data: string): UploadResult {
  let url: URL
  try {
    url = new URL(data)
  } catch {
    throw new Error('仅支持上传图片文件或有效的图片链接')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('仅支持 HTTP 或 HTTPS 图片链接')
  }
  return {
    url: url.href,
    size: 0,
    filename: url.pathname.split('/').pop() || 'image',
  }
}

export function toImageFile(data: UploadParams['data']): File {
  // 编辑器在 iframe 内运行；OSS 上传库需要主窗口的 Blob/File 实例。
  if (typeof data !== 'string') {
    return new File([data], data.name, { type: data.type, lastModified: data.lastModified })
  }
  const match = /^data:(image\/(?:png|jpeg|webp|gif|avif));base64,([\s\S]+)$/.exec(data)
  if (!match || !match[1] || !match[2]) throw new Error('仅支持上传图片文件')
  if (match[2].length > 14 * 1024 * 1024) throw new Error('图片不能超过 10 MB')
  const bytes = Uint8Array.from(atob(match[2]), (char) => char.charCodeAt(0))
  const extension = match[1].split('/')[1] === 'jpeg' ? 'jpg' : match[1].split('/')[1]
  return new File([bytes], `editor-image-${Date.now()}.${extension}`, { type: match[1] })
}
