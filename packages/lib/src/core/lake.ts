/* eslint-disable @typescript-eslint/no-explicit-any */
import { installLakeCommands } from "./plugin";
import { prepareExternalPasteHtml } from "./paste";
import { lakeEditorFrameHtml, lakeViewerFrameHtml } from "./template";
import type { LakeResourceConfig } from "./template";
import { resolveToolbarOption } from "./toolbar";
import type { LakeToolbarConfig } from "./toolbar";
import type { LakeEditorInstance, UploadConfig } from "./types";

export interface LakeOptions {
  value: string;
  format: "lake" | "html";
  isview: boolean;
  placeholder: string;
  upload?: UploadConfig;
  filterOption?: LakeFilterOption;
  toolbar?: LakeToolbarConfig;
  resources?: LakeResourceConfig;
  onReady: (instance: LakeEditorInstance) => void;
  onChange: (lakeContent: string) => void;
  onScroll: (progress: number) => void;
  onSave: () => void;
  onError: (error: Error) => void;
}

export interface LakeCardMenuItem {
  name: string;
  [key: string]: unknown;
}

export interface LakeCardMenuGroup {
  items: LakeCardMenuItem[];
  [key: string]: unknown;
}

export interface LakeCardMenuConfig {
  groups: LakeCardMenuGroup[];
  [key: string]: unknown;
}

export type LakeFilterOption = (config: LakeCardMenuConfig) => LakeCardMenuConfig;

const hiddenCardMenuItems = new Set(["file", "localFile", "video", "audio"]);

function filterCardMenu(config: LakeCardMenuConfig): LakeCardMenuConfig {
  return {
    ...config,
    groups: config.groups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => !hiddenCardMenuItems.has(item.name)),
      }))
      .filter((group) => group.items.length > 0),
  };
}

async function waitForRuntime(frameWindow: Window & { Doc?: any }, isDisposed: () => boolean) {
  const deadline = Date.now() + 15000;
  while (!isDisposed() && Date.now() < deadline) {
    if (frameWindow.Doc) return frameWindow.Doc;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("语雀编辑器资源加载超时");
}

function safeOpenLink(url: string) {
  try {
    const target = new URL(url);
    if (target.protocol === "http:" || target.protocol === "https:") {
      window.open(target.href, "_blank", "noopener,noreferrer");
    }
  } catch {
    /* Ignore invalid document links. */
  }
}

// Lake 桥接参考 Entity-Now/yuque-rich-text 的实现。
export function mountLakeEditor(iframe: HTMLIFrameElement, options: LakeOptions) {
  let disposed = false;
  let editor: any = null;
  let initializing = false;
  let editorDocument: Document | null = null;
  let scrollElement: HTMLElement | null = null;
  let programmaticScrollTop: number | null = null;
  let imageResizeObserver: MutationObserver | null = null;
  let imageResizeTimer: ReturnType<typeof setTimeout> | null = null;

  function getContent(type: string): string {
    if (!editor) return "";
    switch (type) {
      case "lake":
        return editor.getDocument("text/lake", { includeMeta: true });
      case "markdown":
      case "text/markdown":
        return editor.getDocument("text/markdown", { includeMeta: true });
      case "html":
      case "text/html":
        return editor.getDocument("text/html");
      default:
        return editor.queryCommandValue("getSummary", "text/plain");
    }
  }

  const getScrollProgress = () => {
    if (!scrollElement) return 0;
    const maxScrollTop = scrollElement.scrollHeight - scrollElement.clientHeight;
    return maxScrollTop > 0 ? scrollElement.scrollTop / maxScrollTop : 0;
  };

  const onScroll = (event: Event) => {
    if (event.target !== scrollElement && event.target !== editorDocument) return;
    if (programmaticScrollTop !== null) {
      const isProgrammatic = Math.abs(scrollElement!.scrollTop - programmaticScrollTop) < 2;
      programmaticScrollTop = null;
      if (isProgrammatic) return;
    }
    options.onScroll(getScrollProgress());
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) options.onSave();
  };

  const onPaste = (event: ClipboardEvent) => {
    if (!editor || options.isview || event.defaultPrevented) return;
    const target = event.target as Element | null;
    const data = event.clipboardData;
    if (target?.nodeType !== 1 || !target.closest(".ne-engine") || target.closest("ne-card"))
      return;
    if (!data || data.files.length || Array.from(data.types).includes("text/ne-inode")) return;
    const html = data.getData("text/html");
    if (!html || /class=["'][^"']*\blake-content\b/.test(html.slice(0, 200))) return;
    const prepared = prepareExternalPasteHtml(html);
    if (!prepared.trim()) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    editor.kernel.execCommand("paste", {
      types: ["text/html"],
      getData: (type: string) => (type === "text/html" ? prepared : ""),
    });
  };

  async function initialize() {
    if (disposed || initializing || editor) return;
    const document = iframe.contentDocument;
    const frameWindow = iframe.contentWindow as (Window & { Doc?: any }) | null;
    // srcdoc 前的 about:blank 也可能触发 load，必须等待真正的编辑器文档。
    if (!document?.getElementById("root") || !frameWindow) return;
    initializing = true;
    try {
      const runtime = await waitForRuntime(frameWindow, () => disposed);
      if (disposed) return;
      installLakeCommands(runtime);
      const create = options.isview ? runtime.createOpenViewer : runtime.createOpenEditor;
      if (typeof create !== "function") throw new Error("语雀编辑器运行时不完整");
      const image = {
        createUploadPromise:
          options.upload?.uploadImage ??
          (() => Promise.reject(new Error("请配置 upload.uploadImage"))),
      };
      const video = {
        createUploadPromise:
          options.upload?.uploadVideo ??
          (() => Promise.reject(new Error("请配置 upload.uploadVideo"))),
      };
      editor = create(document.getElementById("root"), {
        typography: "classic",
        scrollNode: () => document.querySelector(".ne-editor-wrap"),
        image,
        video,
        slash: { filterOption: options.filterOption ?? filterCardMenu },
        ...(options.toolbar && !options.isview
          ? { toolbar: resolveToolbarOption(runtime, options.toolbar) }
          : {}),
        // disabledPlugins: ["markdownPasteParse"],
        placeholder: options.placeholder,
        defaultFontsize: 14,
      });
      editorDocument = document;
      scrollElement = options.isview
        ? (document.scrollingElement as HTMLElement | null)
        : document.querySelector<HTMLElement>(".ne-editor-wrap");
      document.addEventListener("scroll", onScroll, true);
      editor.on("visitLink", safeOpenLink);
      let contentReady = false;
      let lastNotifiedLake = "";
      const notifyChange = (force = false) => {
        if (!contentReady || !editor) return;
        const lake = getContent("lake");
        if (!force && lake === lastNotifiedLake) return;
        lastNotifiedLake = lake;
        options.onChange(lake);
      };
      if (!options.isview) {
        editor.on("contentchange", () => notifyChange());
        const root = document.getElementById("root");
        if (root) {
          imageResizeObserver = new MutationObserver((mutations) => {
            if (
              !mutations.some(
                ({ target }) =>
                  target.nodeType === 1 &&
                  (target as Element).matches("img.ne-image, .ne-image-box"),
              )
            )
              return;
            if (imageResizeTimer) clearTimeout(imageResizeTimer);
            imageResizeTimer = setTimeout(() => notifyChange(true), 80);
          });
          imageResizeObserver.observe(root, {
            attributes: true,
            attributeFilter: ["width", "height", "style"],
            subtree: true,
          });
        }
      }
      if (options.value)
        editor.setDocument(options.format === "html" ? "text/html" : "lake", options.value);
      else if (!options.isview) editor.setDocument("text/html", "<p></p>");
      document.addEventListener("keydown", onKeyDown, true);
      document.addEventListener("paste", onPaste, true);

      const instance: LakeEditorInstance = {
        setValue(value, format = options.format) {
          if (!editor) return;
          const type = format === "html" ? "text/html" : "text/lake";
          const current = editor.getDocument(type, { includeMeta: true });
          if (value !== current) editor.setDocument(type, value || "");
        },
        setContent(content, type = "text/html") {
          if (!editor) return;
          editor.setDocument(type, content);
          if (!options.isview) {
            iframe.focus();
            editor.execCommand("focus", "end");
          }
        },
        getContent,
        appendContent(html, breakLine = false) {
          if (!editor || options.isview) return;
          if (breakLine) editor.execCommand("breakLine");
          editor.kernel.execCommand("insertHTML", html);
          iframe.focus();
          editor.execCommand("focus");
          editor.renderer?.scrollToCurrentSelection?.();
        },
        focusToStart(offset = 0) {
          if (!editor || options.isview) return;
          iframe.focus();
          const node = editor.kernel.model.document.rootNode.children[offset];
          if (node)
            editor.kernel.execCommand("selection", { ranges: [{ start: { node, offset: 0 } }] });
          editor.execCommand("focus", "start");
        },
        insertBreakLine() {
          if (editor && !options.isview) editor.execCommand("breakLine");
        },
        isEmpty: () => !editor || editor.queryCommandValue("isEmpty"),
        wordCount: () => editor?.queryCommandValue("wordCount") || 0,
        getScrollProgress,
        setScrollProgress(progress) {
          if (!scrollElement || !Number.isFinite(progress)) return;
          const maxScrollTop = Math.max(0, scrollElement.scrollHeight - scrollElement.clientHeight);
          const top = Math.round(maxScrollTop * Math.min(1, Math.max(0, progress)));
          if (Math.abs(scrollElement.scrollTop - top) < 1) return;
          programmaticScrollTop = top;
          scrollElement.scrollTop = top;
        },
      };
      contentReady = true;
      lastNotifiedLake = getContent("lake");
      options.onReady(instance);
    } catch (error) {
      if (!disposed) options.onError(error instanceof Error ? error : new Error(String(error)));
    }
  }

  iframe.addEventListener("load", initialize);
  try {
    iframe.srcdoc = options.isview
      ? lakeViewerFrameHtml(options.resources)
      : lakeEditorFrameHtml(options.resources);
  } catch (error) {
    options.onError(error instanceof Error ? error : new Error(String(error)));
  }

  return () => {
    disposed = true;
    iframe.removeEventListener("load", initialize);
    editorDocument?.removeEventListener("keydown", onKeyDown, true);
    editorDocument?.removeEventListener("paste", onPaste, true);
    editorDocument?.removeEventListener("scroll", onScroll, true);
    imageResizeObserver?.disconnect();
    if (imageResizeTimer) clearTimeout(imageResizeTimer);
    editor?.destroy?.();
    editor = null;
    editorDocument = null;
    scrollElement = null;
  };
}
