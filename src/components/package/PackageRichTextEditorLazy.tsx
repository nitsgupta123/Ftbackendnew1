"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import type PackageRichTextEditor from "./PackageRichTextEditor";

const PackageRichTextEditorDynamic = dynamic(
  () => import("./PackageRichTextEditor"),
  {
    ssr: false,
    loading: () => (
      <div
        className="h-48 animate-pulse rounded-md border border-line bg-surface-muted"
        aria-hidden
      />
    ),
  }
);

type Props = ComponentProps<typeof PackageRichTextEditor>;

export default function PackageRichTextEditorLazy(props: Props) {
  return <PackageRichTextEditorDynamic {...props} />;
}
