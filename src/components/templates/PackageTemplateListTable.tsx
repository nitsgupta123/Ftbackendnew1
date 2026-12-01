"use client";

import { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/icons";
import { deletePackageTemplate } from "@/lib/package-template-api";
import { TEMPLATE_STEP_OPTIONS, type PackageTemplateRecord } from "@/lib/package-template-types";
import { formatPackageDateTime } from "@/lib/format-date";
import { Button } from "@/components/ui/button";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";

const STATUS_STYLES: Record<string, string> = {
  active: "bg-success-soft text-success",
  inactive: "bg-surface-muted text-ink-soft",
};

const TYPE_STYLES: Record<string, string> = {
  full: "bg-violet-50 text-violet-700",
  partial: "bg-warning-soft text-warning",
};

const actionIconClass =
  "inline-flex items-center justify-center size-8 rounded-lg border border-line bg-surface text-brand hover:bg-surface-muted hover:text-brand disabled:opacity-40 disabled:cursor-not-allowed transition-colors";

function formatIncludedSteps(steps: number[]): string {
  if (!steps.length) return "—";
  const labels = steps
    .map((step) => TEMPLATE_STEP_OPTIONS.find((o) => o.step === step)?.label ?? `Step ${step}`)
    .slice(0, 3);
  const suffix = steps.length > 3 ? ` +${steps.length - 3}` : "";
  return labels.join(", ") + suffix;
}

interface PackageTemplateListTableProps {
  templates: PackageTemplateRecord[];
  loading?: boolean;
  emptyMessage?: string;
  canDelete?: boolean;
  onView?: (template: PackageTemplateRecord) => void;
  onEdit?: (template: PackageTemplateRecord) => void;
  onTemplateRemoved?: (id: number) => void;
}

function TemplateRowActions({
  template,
  canDelete,
  onView,
  onEdit,
  onTemplateRemoved,
}: {
  template: PackageTemplateRecord;
  canDelete?: boolean;
  onView?: (template: PackageTemplateRecord) => void;
  onEdit?: (template: PackageTemplateRecord) => void;
  onTemplateRemoved?: (id: number) => void;
}) {
  const [busy, setBusy] = useState(false);

  async function handleDelete() {
    if (!window.confirm(`Delete "${template.name}"? This cannot be undone.`)) return;

    setBusy(true);
    try {
      await deletePackageTemplate(template.id);
      onTemplateRemoved?.(template.id);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Failed to delete template");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        variant="ghost"
        onClick={() => onView?.(template)}
        className={actionIconClass}
        title="View"
      >
        <Icon name="Eye" size={16} />
      </Button>
      <Button
        type="button"
        variant="ghost"
        onClick={() => onEdit?.(template)}
        className={actionIconClass}
        title="Edit"
      >
        <Icon name="Pencil" size={16} />
      </Button>
      <Link
        href={`/add-package?templateId=${template.id}`}
        className={actionIconClass}
        title="Use template"
      >
        <Icon name="FileSpreadsheet" size={16} />
      </Link>
      {canDelete && (
        <Button
          type="button"
          variant="ghost"
          onClick={handleDelete}
          disabled={busy}
          className={actionIconClass}
          title="Delete"
        >
          <Icon name="Trash2" size={16} />
        </Button>
      )}
    </div>
  );
}

export default function PackageTemplateListTable({
  templates,
  loading = false,
  emptyMessage = "No templates found.",
  canDelete = false,
  onView,
  onEdit,
  onTemplateRemoved,
}: PackageTemplateListTableProps) {
  if (loading) {
    return (
      <div className="bg-surface rounded-xl border border-line p-12 text-center text-sm text-ink-muted">
        Loading templates…
      </div>
    );
  }

  if (!templates.length) {
    return (
      <div className="bg-surface rounded-xl border border-line p-12 text-center text-sm text-ink-muted">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="bg-surface rounded-xl border border-line overflow-hidden">
      <div className="overflow-x-auto">
        <Table className="w-full text-sm">
          <TableHeader>
            <TableRow className="border-b border-line bg-surface-muted/80">
              <TableHead className="text-left px-4 py-3 font-semibold text-ink-soft whitespace-nowrap">
                Template
              </TableHead>
              <TableHead className="text-left px-4 py-3 font-semibold text-ink-soft whitespace-nowrap">
                Type
              </TableHead>
              <TableHead className="text-left px-4 py-3 font-semibold text-ink-soft whitespace-nowrap">
                Included Steps
              </TableHead>
              <TableHead className="text-left px-4 py-3 font-semibold text-ink-soft whitespace-nowrap">
                Usage
              </TableHead>
              <TableHead className="text-left px-4 py-3 font-semibold text-ink-soft whitespace-nowrap">
                Status
              </TableHead>
              <TableHead className="text-left px-4 py-3 font-semibold text-ink-soft whitespace-nowrap">
                Order
              </TableHead>
              <TableHead className="text-left px-4 py-3 font-semibold text-ink-soft whitespace-nowrap">
                Last Updated
              </TableHead>
              <TableHead className="text-left px-4 py-3 font-semibold text-ink-soft whitespace-nowrap">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-line">
            {templates.map((template) => (
              <TableRow key={template.id} className="hover:bg-surface-muted/50 transition-colors">
                <TableCell className="px-4 py-3">
                  <div className="font-medium text-ink">{template.name}</div>
                  <div className="text-xs text-ink-muted font-mono mt-0.5">{template.slug}</div>
                  {template.is_default && (
                    <span className="inline-flex mt-1 text-xs font-medium text-brand">
                      Default
                    </span>
                  )}
                </TableCell>
                <TableCell className="px-4 py-3">
                  <span
                    className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
                      TYPE_STYLES[template.template_type] ?? TYPE_STYLES.partial
                    }`}
                  >
                    {template.template_type}
                  </span>
                </TableCell>
                <TableCell className="px-4 py-3 text-ink-soft text-xs max-w-[220px]">
                  {formatIncludedSteps(template.included_steps)}
                </TableCell>
                <TableCell className="px-4 py-3 text-ink-soft">{template.usage_count}</TableCell>
                <TableCell className="px-4 py-3">
                  <span
                    className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
                      STATUS_STYLES[template.status] ?? STATUS_STYLES.inactive
                    }`}
                  >
                    {template.status}
                  </span>
                </TableCell>
                <TableCell className="px-4 py-3 text-ink-soft">{template.display_order}</TableCell>
                <TableCell className="px-4 py-3 text-ink-soft text-xs">
                  {formatPackageDateTime(template.updated_at)}
                </TableCell>
                <TableCell className="px-4 py-3">
                  <TemplateRowActions
                    template={template}
                    canDelete={canDelete}
                    onView={onView}
                    onEdit={onEdit}
                    onTemplateRemoved={onTemplateRemoved}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
