import { useEffect, useRef } from 'react'
import { createYuqueRichText, sanitizeRichTextHtml } from '@dy-kit/yuque-rich-text'
import type { LakeEditorInstance, YuqueRichTextConfig } from '@dy-kit/yuque-rich-text'

interface Props {
  value: string
  config?: Pick<YuqueRichTextConfig, 'placeholder' | 'upload' | 'filterOption' | 'toolbar' | 'resources'>
  readOnly?: boolean
  title?: string
  sanitizeHtml?: (html: string) => string
  onReady?: (instance: LakeEditorInstance) => void
  onChange?: (html: string, lake: string) => void
  onScroll?: (progress: number) => void
  onSave?: () => void
  onError?: (error: Error) => void
}

export default function YuqueEditor(props: Props) {
  const frame = useRef<HTMLIFrameElement>(null)
  const instance = useRef<LakeEditorInstance | null>(null)
  const lastHtml = useRef('')
  const latest = useRef(props)
  const { config, readOnly, value } = props

  useEffect(() => { latest.current = props })

  useEffect(() => {
    if (!frame.current) return
    const controller = createYuqueRichText(frame.current, {
      ...config,
      value: latest.current.value,
      format: 'html',
      isview: readOnly,
      onReady(editor) {
        instance.current = editor
        latest.current.onReady?.(editor)
      },
      onChange(lake) {
        if (!instance.current) return
        const sanitize = latest.current.sanitizeHtml ?? sanitizeRichTextHtml
        lastHtml.current = sanitize(instance.current.getContent('html'))
        latest.current.onChange?.(lastHtml.current, lake)
      },
      onScroll: progress => latest.current.onScroll?.(progress),
      onSave: () => latest.current.onSave?.(),
      onError: error => latest.current.onError?.(error),
    })
    // 初始化失败由 onError 处理，提前卸载也会拒绝 ready。
    void controller.ready.catch(() => {})
    return () => {
      instance.current = null
      controller.destroy()
    }
  }, [config, readOnly])

  useEffect(() => {
    if (value !== lastHtml.current) instance.current?.setValue(value, 'html')
  }, [value])

  return <iframe ref={frame} title={props.title ?? '富文本编辑器'} className="demo-frame"
    style={{ display: 'block', width: '100%', border: 0, minHeight: 420 }} />
}
