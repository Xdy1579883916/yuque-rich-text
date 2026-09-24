/* eslint-disable @typescript-eslint/no-explicit-any */

// Lake 没有 TypeScript 声明；以下桥接逻辑参考 Entity-Now/yuque-rich-text。
export function installLakeCommands(runtime: any) {
  const { Command, KernelPlugin, OpenEditorFactory, SelectionUtil } = runtime

  class InsertHtmlCommand extends Command {
    execute(editing: any, html: string) {
      const job = editing.newJob()
      const kernel = this.kernel
      let node = kernel.readData('text/html', html, {
        from: 'insert',
        self: false,
        forceText: false,
      })
      if (!node) return false
      node = kernel.getExtendMethod('normalizeINodeTree')?.(job, node) || node
      job.setSelection(SelectionUtil.insertINode(job, job.getSelection(), node))
      editing.commitJob(job)
      return true
    }
  }

  class HtmlKernelPlugin extends KernelPlugin {
    static PluginName = 'LocalRichTextPlugin'

    init(kernel: any) {
      kernel.registerCommand('insertHTML', new InsertHtmlCommand())
      const htmlService = kernel.getService({ value: 'IHTMLKernelService' })
      if (!htmlService) return
      for (const [tag, name] of [
        ['blockquote', 'quote'],
        ['code', 'code'],
      ]) {
        htmlService.registerHTMLNodeReader([tag], {
          readNode(context: any, node: any) {
            context.setNode({ id: node.attrs.id || '', type: 'element', name, attrs: {} })
          },
          leaveNode() {},
        })
      }
    }
  }

  OpenEditorFactory.registerKernelPlugin([HtmlKernelPlugin])
}
