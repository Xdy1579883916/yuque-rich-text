export interface ScrollProgressHandle {
  getScrollProgress: () => number
  setScrollProgress: (progress: number) => void
}

export interface ScrollSyncController {
  bindEditor: (instance: ScrollProgressHandle | null) => void
  bindViewer: (instance: ScrollProgressHandle | null) => void
  onEditorScroll: (progress: number) => void
  onViewerScroll: (progress: number) => void
  setEnabled: (enabled: boolean) => void
  isEnabled: () => boolean
  destroy: () => void
}

/** Connects two Lake instances by their relative vertical scroll progress. */
export function createScrollSync(enabled = true): ScrollSyncController {
  let editor: ScrollProgressHandle | null = null
  let viewer: ScrollProgressHandle | null = null
  let active = enabled
  let updating: 'editor' | 'viewer' | null = null

  function alignViewer() {
    if (active && editor && viewer) forward(viewer, 'viewer', editor.getScrollProgress())
  }

  function forward(target: ScrollProgressHandle | null, side: 'editor' | 'viewer', progress: number) {
    if (!active || !target || !Number.isFinite(progress) || updating === side) return
    updating = side
    try {
      target.setScrollProgress(Math.min(1, Math.max(0, progress)))
    } finally {
      updating = null
    }
  }

  return {
    bindEditor(instance) {
      editor = instance
      alignViewer()
    },
    bindViewer(instance) {
      viewer = instance
      alignViewer()
    },
    onEditorScroll(progress) {
      if (updating === 'editor') return
      forward(viewer, 'viewer', progress)
    },
    onViewerScroll(progress) {
      if (updating === 'viewer') return
      forward(editor, 'editor', progress)
    },
    setEnabled(enabled) {
      active = enabled
      if (enabled) alignViewer()
    },
    isEnabled: () => active,
    destroy() {
      active = false
      editor = null
      viewer = null
    },
  }
}
