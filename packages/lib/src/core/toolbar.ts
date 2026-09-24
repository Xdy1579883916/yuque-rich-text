export interface LakeToolbarConfig {
  /** Button names from Lake's toolbarItems, in display order. Use '|' as a separator. */
  default?: readonly string[]
  /** Overrides the toolbar shown in a table selection. */
  table?: readonly string[]
  /** Overrides the toolbar shown in a code block. */
  codeblock?: readonly string[]
}

interface ToolbarOption {
  agentConfig: Record<string, { items: unknown[] }>
}

interface ToolbarRuntime {
  toolbarItems: Record<string, unknown>
  ToolbarOptionHelper: {
    start(items?: unknown[]): { getOption(): ToolbarOption }
  }
}

function resolveItems(names: readonly string[], items: Record<string, unknown>): unknown[] {
  return names.map((name) => {
    if (name === '|') return name
    if (!Object.hasOwn(items, name)) throw new Error(`未知的 Lake 工具栏按钮：${name}`)
    return items[name]
  })
}

/** Uses Lake's own helper to keep its selection-specific defaults in sync. */
export function resolveToolbarOption(runtime: ToolbarRuntime, config: LakeToolbarConfig): ToolbarOption {
  const defaultItems = config.default && resolveItems(config.default, runtime.toolbarItems)
  const option = runtime.ToolbarOptionHelper.start(defaultItems).getOption()
  if (config.table) option.agentConfig.table = { items: resolveItems(config.table, runtime.toolbarItems) }
  if (config.codeblock)
    option.agentConfig.codeblock = { items: resolveItems(config.codeblock, runtime.toolbarItems) }
  return option
}
