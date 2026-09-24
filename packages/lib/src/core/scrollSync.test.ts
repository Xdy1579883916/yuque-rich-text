import { describe, expect, it, vi } from 'vite-plus/test'
import { createScrollSync } from './scrollSync'

describe('createScrollSync', () => {
  it('双向按进度同步，并在重新开启时按编辑器当前位置对齐', () => {
    const sync = createScrollSync()
    const editor = { getScrollProgress: () => 0.4, setScrollProgress: vi.fn() }
    const viewer = { getScrollProgress: () => 0.7, setScrollProgress: vi.fn() }
    sync.bindEditor(editor)
    sync.bindViewer(viewer)
    expect(viewer.setScrollProgress).toHaveBeenCalledWith(0.4)

    sync.onEditorScroll(0.8)
    expect(viewer.setScrollProgress).toHaveBeenLastCalledWith(0.8)
    sync.onViewerScroll(0.2)
    expect(editor.setScrollProgress).toHaveBeenCalledWith(0.2)

    sync.setEnabled(false)
    sync.onEditorScroll(0.1)
    expect(viewer.setScrollProgress).toHaveBeenCalledTimes(2)
    sync.setEnabled(true)
    expect(viewer.setScrollProgress).toHaveBeenLastCalledWith(0.4)
  })

  it('阻止同步回调反向循环，销毁后不再同步', () => {
    const sync = createScrollSync()
    const editor = { getScrollProgress: () => 0, setScrollProgress: vi.fn(() => sync.onEditorScroll(0.6)) }
    const viewer = { getScrollProgress: () => 0, setScrollProgress: vi.fn(() => sync.onViewerScroll(0.6)) }
    sync.bindEditor(editor)
    sync.bindViewer(viewer)
    viewer.setScrollProgress.mockClear()
    sync.onEditorScroll(0.6)
    expect(viewer.setScrollProgress).toHaveBeenCalledTimes(1)
    expect(editor.setScrollProgress).not.toHaveBeenCalled()
    sync.destroy()
    sync.onEditorScroll(0.9)
    expect(viewer.setScrollProgress).toHaveBeenCalledTimes(1)
  })
})
