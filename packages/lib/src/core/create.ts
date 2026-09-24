import { mountLakeEditor } from './lake'
import type { LakeFilterOption } from './lake'
import type { LakeToolbarConfig } from './toolbar'
import type { LakeEditorInstance, UploadConfig } from './types'
import type { LakeResourceConfig } from './template'

export interface YuqueRichTextConfig {
  value?: string
  format?: 'lake' | 'html'
  isview?: boolean
  placeholder?: string
  upload?: UploadConfig
  /** Replaces the default slash/card menu filter. */
  filterOption?: LakeFilterOption
  /** Selects and orders Lake's built-in toolbar buttons. */
  toolbar?: LakeToolbarConfig
  /** Override the script and stylesheet URLs loaded inside the editor/viewer iframe. */
  resources?: LakeResourceConfig
  onReady?: (instance: LakeEditorInstance) => void
  onChange?: (lakeContent: string) => void
  onScroll?: (progress: number) => void
  onSave?: () => void
  onError?: (error: Error) => void
}

export interface YuqueRichTextController {
  ready: Promise<LakeEditorInstance>
  destroy: () => void
}

/** Mounts the editor or viewer into an iframe without a UI framework. */
export function createYuqueRichText(
  iframe: HTMLIFrameElement,
  config: YuqueRichTextConfig = {},
): YuqueRichTextController {
  let settled = false
  let resolveReady!: (instance: LakeEditorInstance) => void
  let rejectReady!: (error: Error) => void
  const ready = new Promise<LakeEditorInstance>((resolve, reject) => {
    resolveReady = resolve
    rejectReady = reject
  })
  const dispose = mountLakeEditor(iframe, {
    value: config.value ?? '',
    format: config.format ?? 'lake',
    isview: config.isview ?? false,
    placeholder: config.placeholder ?? '输入内容…',
    upload: config.upload,
    filterOption: config.filterOption,
    toolbar: config.toolbar,
    resources: config.resources,
    onReady(instance) {
      settled = true
      resolveReady(instance)
      config.onReady?.(instance)
    },
    onChange: (content) => config.onChange?.(content),
    onScroll: (progress) => config.onScroll?.(progress),
    onSave: () => config.onSave?.(),
    onError(error) {
      if (!settled) {
        settled = true
        rejectReady(error)
      }
      config.onError?.(error)
    },
  })

  return {
    ready,
    destroy() {
      dispose()
      if (!settled) {
        settled = true
        rejectReady(new Error('编辑器在加载完成前已销毁'))
      }
    },
  }
}
