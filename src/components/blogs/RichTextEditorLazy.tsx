"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import type BlogRichTextEditor from "./BlogRichTextEditor";

/**
 * The TipTap editor pulls in ~600 kB of editor/extension code. Loading it
 * lazily keeps that weight out of the initial bundle for every route that only
 * embeds a rich-text field (blogs, pages, package steps).
 */
const BlogRichTextEditorDynamic = dynamic(() => import("./BlogRichTextEditor"), {
  ssr: false,
  loading: () => (
    <div
      className="h-48 animate-pulse rounded-md border border-line bg-surface-muted"
      aria-hidden
    />
  ),
});

type Props = ComponentProps<typeof BlogRichTextEditor>;

export default function RichTextEditorLazy(props: Props) {
  return <BlogRichTextEditorDynamic {...props} />;
}
