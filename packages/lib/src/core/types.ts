export interface UploadParams {
  data: File | string
}

export interface UploadResult {
  url: string
  size: number
  filename: string
}

export interface UploadConfig {
  uploadImage?: (params: UploadParams) => Promise<UploadResult>
  uploadVideo?: (params: UploadParams) => Promise<UploadResult>
}

export type ContentType = 'lake' | 'html' | 'markdown' | 'description'

export interface YuqueEditorRef {
  setContent: (content: string, type?: 'text/html' | 'text/lake') => void
  getContent: (type: ContentType) => string
  appendContent: (html: string, breakLine?: boolean) => void
  focusToStart: (offset?: number) => void
  insertBreakLine: () => void
  isEmpty: () => boolean
  wordCount: () => number
  getScrollProgress: () => number
  setScrollProgress: (progress: number) => void
}

export interface LakeEditorInstance extends YuqueEditorRef {
  setValue: (value: string, format?: 'lake' | 'html') => void
}
