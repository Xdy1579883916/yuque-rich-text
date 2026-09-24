import { describe, expect, it } from 'vite-plus/test'
import { resolveToolbarOption } from './toolbar'

const bold = { name: 'bold' }
const undo = { name: 'undo' }

function runtime() {
  return {
    toolbarItems: { bold, undo },
    ToolbarOptionHelper: {
      start(items?: unknown[]) {
        return {
          getOption() {
            return {
              agentConfig: {
                default: { items: items ?? [undo] },
                table: { items: items ?? [undo] },
                codeblock: { items: ['codeblock-bold'] },
              },
            }
          },
        }
      },
    },
  }
}

describe('resolveToolbarOption', () => {
  it('keeps runtime defaults when a context is not configured', () => {
    const option = resolveToolbarOption(runtime(), { table: ['bold'] })
    expect(option.agentConfig.default.items).toEqual([undo])
    expect(option.agentConfig.table.items).toEqual([bold])
    expect(option.agentConfig.codeblock.items).toEqual(['codeblock-bold'])
  })

  it('resolves button names and separators in order', () => {
    const option = resolveToolbarOption(runtime(), {
      default: ['undo', '|', 'bold'],
      codeblock: ['bold'],
    })
    expect(option.agentConfig.default.items).toEqual([undo, '|', bold])
    expect(option.agentConfig.codeblock.items).toEqual([bold])
  })

  it('reports unknown button names', () => {
    expect(() => resolveToolbarOption(runtime(), { default: ['missing'] })).toThrow(
      '未知的 Lake 工具栏按钮：missing',
    )
  })
})
