"use client";

import { useEffect, useReducer } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { Mark, mergeAttributes } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import BulletList from "@tiptap/extension-bullet-list";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import { TextStyle } from "@tiptap/extension-text-style";
import { Color } from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Link2,
  Highlighter,
  Type,
  Undo2,
  Redo2,
} from "lucide-react";

export type PackageListStyle = "main" | "divider" | "detail";

interface PackageRichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  caption?: string;
}

const BrandGold = Mark.create({
  name: "brandGold",
  parseHTML() {
    return [{ tag: 'span[data-brand-gold="true"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      "span",
      mergeAttributes(HTMLAttributes, {
        "data-brand-gold": "true",
        class: "pkg-brand-gold",
      }),
      0,
    ];
  },
  addCommands() {
    return {
      toggleBrandGold:
        () =>
        ({ commands }) =>
          commands.toggleMark(this.name),
    };
  },
});

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    brandGold: {
      toggleBrandGold: () => ReturnType;
    };
  }
}

const StyledBulletList = BulletList.extend({
  addAttributes() {
    return {
      listStyle: {
        default: "main" as PackageListStyle,
        parseHTML: (element) =>
          (element.getAttribute("data-list-style") as PackageListStyle) || "main",
        renderHTML: (attributes) => ({
          "data-list-style": attributes.listStyle || "main",
          class: `pkg-list pkg-list--${attributes.listStyle || "main"}`,
        }),
      },
    };
  },
});

const toolbarButtonClass =
  "h-7 px-2.5 text-xs font-medium rounded-[6px] transition-all duration-150 border inline-flex items-center gap-1 bg-surface text-ink-soft border-line hover:border-gray-400 hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-40";
const toolbarActiveClass =
  "bg-navy text-white border-navy shadow-sm hover:bg-navy hover:border-navy";

function isListStyleActive(editor: NonNullable<ReturnType<typeof useEditor>>, style: PackageListStyle) {
  return (
    editor.isActive("bulletList") &&
    (editor.getAttributes("bulletList").listStyle as PackageListStyle | undefined) === style
  );
}

function toggleListStyle(
  editor: NonNullable<ReturnType<typeof useEditor>>,
  style: PackageListStyle
) {
  if (isListStyleActive(editor, style)) {
    editor.chain().focus().toggleBulletList().run();
    return;
  }

  if (editor.isActive("bulletList")) {
    editor.chain().focus().updateAttributes("bulletList", { listStyle: style }).run();
    return;
  }

  editor
    .chain()
    .focus()
    .toggleBulletList()
    .updateAttributes("bulletList", { listStyle: style })
    .run();
}

function useEditorRefresh(editor: Editor | null) {
  const [, refresh] = useReducer((count: number) => count + 1, 0);

  useEffect(() => {
    if (!editor) return;
    const handleUpdate = () => refresh();
    editor.on("transaction", handleUpdate);
    editor.on("selectionUpdate", handleUpdate);
    return () => {
      editor.off("transaction", handleUpdate);
      editor.off("selectionUpdate", handleUpdate);
    };
  }, [editor]);
}

export default function PackageRichTextEditor({
  value,
  onChange,
  placeholder = "Write content…",
  label,
  caption,
}: PackageRichTextEditorProps) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        bulletList: false,
        orderedList: false,
        heading: false,
        codeBlock: false,
        blockquote: false,
        link: false,
        underline: false,
      }),
      StyledBulletList,
      BrandGold,
      Underline,
      Link.configure({
        openOnClick: false,
        autolink: true,
        defaultProtocol: "https",
        HTMLAttributes: {
          class: "pkg-editor-link",
          target: "_blank",
          rel: "noopener noreferrer",
        },
      }),
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
    ],
    content: value || "",
    editorProps: {
      attributes: {
        class:
          "pkg-editor-content min-h-[140px] px-4 py-3 text-sm text-ink focus:outline-none",
        "data-placeholder": placeholder,
      },
    },
    onUpdate: ({ editor: activeEditor }) => {
      const html = activeEditor.getHTML();
      onChange(html === "<p></p>" ? "" : html);
    },
  });

  useEffect(() => {
    if (!editor) return;
    const current = editor.getHTML();
    const next = value || "";
    if (next !== current && next !== (current === "<p></p>" ? "" : current)) {
      editor.commands.setContent(next || "", { emitUpdate: false });
    }
  }, [editor, value]);

  useEditorRefresh(editor);

  const currentTextColor = editor?.getAttributes("textStyle").color as string | undefined;
  const currentHighlightColor = editor?.getAttributes("highlight").color as string | undefined;

  if (!editor) {
    return (
      <div>
        {label && (
          <label className="block text-sm font-semibold text-ink mb-2">{label}</label>
        )}
        <div className="min-h-[180px] rounded-lg border border-line bg-surface-muted" />
      </div>
    );
  }

  return (
    <div>
      {label && (
        <label className="block text-sm font-semibold text-ink mb-2">{label}</label>
      )}

      <div className="overflow-hidden rounded-lg border border-line">
        <div className="flex flex-wrap items-center gap-1.5 border-b border-line bg-surface-muted px-3 py-2">
          <button
            type="button"
            className={toolbarButtonClass}
            onClick={() => editor.chain().focus().undo().run()}
            disabled={!editor.can().undo()}
            title="Undo"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            className={toolbarButtonClass}
            onClick={() => editor.chain().focus().redo().run()}
            disabled={!editor.can().redo()}
            title="Redo"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>

          <span className="mx-0.5 h-5 w-px bg-line" />

          <button
            type="button"
            className={`${toolbarButtonClass} ${editor.isActive("bold") ? toolbarActiveClass : ""}`}
            onClick={() => editor.chain().focus().toggleBold().run()}
            title="Bold"
          >
            <Bold className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            className={`${toolbarButtonClass} ${editor.isActive("italic") ? toolbarActiveClass : ""}`}
            onClick={() => editor.chain().focus().toggleItalic().run()}
            title="Italic"
          >
            <Italic className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            className={`${toolbarButtonClass} ${editor.isActive("underline") ? toolbarActiveClass : ""}`}
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            title="Underline"
          >
            <UnderlineIcon className="h-3.5 w-3.5" />
          </button>

          <label className={`${toolbarButtonClass} cursor-pointer`} title="Text color">
            <Type className="h-3.5 w-3.5" style={{ color: currentTextColor || "#1F2A44" }} />
            <input
              type="color"
              value={currentTextColor || "#1F2A44"}
              onChange={(event) => editor.chain().focus().setColor(event.target.value).run()}
              className="sr-only"
              aria-label="Text color"
            />
          </label>

          <label className={`${toolbarButtonClass} cursor-pointer`} title="Highlight color">
            <Highlighter className="h-3.5 w-3.5" />
            <input
              type="color"
              value={currentHighlightColor || "#FFF3C4"}
              onChange={(event) =>
                editor.chain().focus().setHighlight({ color: event.target.value }).run()
              }
              className="sr-only"
              aria-label="Highlight color"
            />
          </label>

          <button
            type="button"
            className={`${toolbarButtonClass} ${editor.isActive("link") ? toolbarActiveClass : ""}`}
            onClick={() => {
              const previousUrl = editor.getAttributes("link").href as string | undefined;
              const url = window.prompt("Enter URL", previousUrl ?? "https://");
              if (url === null) return;
              const trimmed = url.trim();
              if (!trimmed) {
                editor.chain().focus().extendMarkRange("link").unsetLink().run();
                return;
              }
              const href = /^(https?:|mailto:|tel:|\/|#)/i.test(trimmed)
                ? trimmed
                : `https://${trimmed}`;
              editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
            }}
            title="Link"
          >
            <Link2 className="h-3.5 w-3.5" />
          </button>

          <span className="mx-0.5 h-5 w-px bg-line" />

          <button
            type="button"
            className={`${toolbarButtonClass} ${isListStyleActive(editor, "main") ? toolbarActiveClass : ""}`}
            onClick={() => toggleListStyle(editor, "main")}
            title="Main bullet"
          >
            • Main
          </button>

          <button
            type="button"
            className={`${toolbarButtonClass} ${isListStyleActive(editor, "divider") ? toolbarActiveClass : ""}`}
            onClick={() => toggleListStyle(editor, "divider")}
            title="Divider style"
          >
            / Divider
          </button>

          <button
            type="button"
            className={`${toolbarButtonClass} ${isListStyleActive(editor, "detail") ? toolbarActiveClass : ""}`}
            onClick={() => toggleListStyle(editor, "detail")}
            title="Detail style"
          >
            – Detail
          </button>

          <button
            type="button"
            className={`${toolbarButtonClass} ${editor.isActive("brandGold") ? toolbarActiveClass : ""}`}
            onClick={() => editor.chain().focus().toggleBrandGold().run()}
            title="Brand gold"
          >
            Brand gold
          </button>
        </div>

        <EditorContent editor={editor} />
      </div>

      {caption && <p className="mt-1.5 text-xs italic text-ink-subtle">{caption}</p>}
    </div>
  );
}
