"use client";

import { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/icons";
import PackageDetailsModal from "@/components/packages/PackageDetailsModal";
import {
  archivePackageRecord,
  deletePackageRecord,
  getPackageEditHref,
  getPackageRecordKey,
  getRestoreStatus,
  isWizardPackage,
  restorePackageRecord,
} from "@/lib/package-api";
import type { PackageRecord } from "@/lib/package-types";
import { formatPackageDate, formatPackageTime } from "@/lib/format-date";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui/table";

const STATUS_STYLES: Record<string, string> = {
  draft: "bg-surface-muted text-ink-soft",
  pending_review: "bg-warning-soft text-warning",
  published: "bg-success-soft text-success",
  archived: "bg-slate-100 text-slate-600",
  deleted: "bg-danger-soft text-danger"
};

interface PackageListTableProps {
  packages: PackageRecord[];
  loading?: boolean;
  emptyMessage?: string;
  showValidity?: boolean;
  showSupplier?: boolean;
  readOnly?: boolean;
  variant?: "default" | "dashboard";
  fullActions?: boolean;
  onPackageRemoved?: (pkg: PackageRecord) => void;
  onPackageUpdated?: (pkg: PackageRecord) => void;
}

const actionIconClass =
"inline-flex items-center justify-center size-8 rounded-lg border border-line bg-surface text-brand hover:bg-surface-muted hover:text-brand disabled:opacity-40 disabled:cursor-not-allowed transition-colors";

const actionLinkClass =
"text-brand font-medium hover:underline";

function formatUpdatedTimeAndName(pkg: PackageRecord): string {
  if (!pkg.updated_at) return "—";
  const time = formatPackageTime(pkg.updated_at);
  return pkg.updated_by ? `${time} · ${pkg.updated_by}` : time;
}

function getPackageDisplayId(pkg: PackageRecord): string {
  return pkg.slug || `ID #${pkg.package_id ?? pkg.id}`;
}

function PackageNameButton({
  pkg,
  onClick,
  titleClassName
}: {
  pkg: PackageRecord;
  onClick: () => void;
  titleClassName: string;
}) {
  return (
    <Button
      type="button"
      onClick={onClick}
      variant="ghost"
      size="sm"
      className="h-auto w-full max-w-full flex-col items-start justify-start gap-0 bg-transparent hover:bg-transparent px-0 py-0 text-left cursor-pointer group"
    >
      <span className={`block w-full max-w-full whitespace-normal break-words leading-snug ${titleClassName}`}>
        {pkg.package_title || "Untitled package"}
      </span>
      <span className="block w-full max-w-full whitespace-normal break-all text-xs text-ink-subtle mt-0.5 leading-snug">
        {getPackageDisplayId(pkg)}
      </span>
    </Button>
  );
}

function PackageRowActions({
  pkg,
  editHref,
  onPackageRemoved,
  onPackageUpdated





}: {pkg: PackageRecord;editHref: string;onPackageRemoved?: (pkg: PackageRecord) => void;onPackageUpdated?: (pkg: PackageRecord) => void;}) {
  const [busy, setBusy] = useState(false);

  async function handleDelete() {
    const title = pkg.package_title || "this package";
    if (!window.confirm(`Delete "${title}"? This cannot be undone.`)) return;

    setBusy(true);
    try {
      await deletePackageRecord(pkg);
      onPackageRemoved?.(pkg);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Failed to delete package");
    } finally {
      setBusy(false);
    }
  }

  async function handleArchive() {
    if (pkg.status === "archived") {
      window.alert("This package is already archived.");
      return;
    }
    const title = pkg.package_title || "this package";
    if (
      !window.confirm(
        `Archive "${title}"?\n\nIt leaves the website and moves to Archived Packages. You can restore it later.`
      )
    )
      return;

    setBusy(true);
    try {
      const { package: updated } = await archivePackageRecord(pkg);
      onPackageUpdated?.(updated);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Failed to archive package");
    } finally {
      setBusy(false);
    }
  }

  async function handleRestore() {
    const title = pkg.package_title || "this package";
    const restoreStatus = getRestoreStatus(pkg);
    const target = restoreStatus === "published" ? "published" : "draft";
    if (
      !window.confirm(
        `Restore "${title}" as ${target}?\n\n${
          target === "draft"
            ? "This package was never published, so it returns to Draft Packages for you to finish."
            : "It was published before archiving, so it becomes active again."
        }`
      )
    )
      return;

    setBusy(true);
    try {
      const { package: updated } = await restorePackageRecord(pkg);
      onPackageUpdated?.(updated);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Failed to restore package");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-2">
      <Link href={editHref} className={actionIconClass} title="Edit">
        <Icon name="Pencil" size={16} />
      </Link>
      <Button
        type="button"
        onClick={handleDelete}
        disabled={busy}
        variant="ghost"
        className={actionIconClass}
        title="Delete permanently">
        
        <Icon name="Trash2" size={16} />
      </Button>
      {pkg.status === "archived" ? (
        <Button
          type="button"
          onClick={handleRestore}
          disabled={busy}
          variant="ghost"
          className={actionIconClass}
          title="Restore package">
          
          <Icon name="RotateCcw" size={16} />
        </Button>
      ) : (
        <Button
          type="button"
          onClick={handleArchive}
          disabled={busy}
          variant="ghost"
          className={actionIconClass}
          title="Archive package">
          
          <Icon name="Archive" size={16} />
        </Button>
      )}
    </div>);

}

export default function PackageListTable({
  packages,
  loading = false,
  emptyMessage = "No packages found.",
  showValidity = false,
  showSupplier = false,
  readOnly = false,
  variant = "default",
  fullActions = false,
  onPackageRemoved,
  onPackageUpdated
}: PackageListTableProps) {
  const [selectedPackage, setSelectedPackage] = useState<PackageRecord | null>(null);

  if (loading) {
    return (
      <div className="bg-surface rounded-xl border border-line p-8 text-center text-sm text-ink-muted">
        Loading packages from API...
      </div>);

  }

  if (!packages.length) {
    return (
      <div className="bg-surface rounded-xl border border-line p-8 text-center">
        <p className="text-sm text-ink-muted">{emptyMessage}</p>
        <Link
          href="/add-package"
          className="inline-flex mt-4 h-10 px-5 items-center text-sm font-medium text-white bg-brand rounded-lg hover:bg-brand/90">
          
          Add New Package
        </Link>
      </div>);

  }

  if (variant === "dashboard") {
    return (
      <>
      <PackageDetailsModal
          pkg={selectedPackage}
          onClose={() => setSelectedPackage(null)} />
        
      <div className="rounded-xl border border-line bg-surface overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-5 py-4 border-b border-line">
          <h3 className="text-base font-semibold text-ink">Recent Packages</h3>
          <Link
              href="/packages/all"
              className="text-xs font-medium text-brand hover:underline">
              
            View all packages
          </Link>
        </div>
        <Table className="w-full table-fixed text-sm">
            <TableHeader className="bg-surface-muted border-b border-line">
              <TableRow className="text-left text-xs font-medium text-ink-muted">
                <TableHead className="px-3 py-2">Package Name</TableHead>
                <TableHead className="px-3 py-2">Source</TableHead>
                <TableHead className="px-3 py-2">Destination</TableHead>
                <TableHead className="px-3 py-2">Status</TableHead>
                <TableHead className="px-3 py-2">Created By</TableHead>
                <TableHead className="px-3 py-2">Last Updated</TableHead>
                <TableHead className="px-3 py-2">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-line">
              {packages.slice(0, 5).map((pkg) => {
                  const statusText = pkg.status.replaceAll("_", " ");
                  const destination =
                  pkg.package_basics?.countriesCovered ||
                  pkg.package_basics?.citiesOrRegions ||
                  "International";
                  const editHref = getPackageEditHref(pkg);

                  return (
                    <TableRow key={getPackageRecordKey(pkg)} className="hover:bg-surface-muted">
                    <TableCell className="w-[35%] px-3 py-3 whitespace-normal">
                      <PackageNameButton
                        pkg={pkg}
                        onClick={() => setSelectedPackage(pkg)}
                        titleClassName="font-medium text-ink group-hover:text-brand transition-colors"
                      />
                    </TableCell>
                    <TableCell className="px-3 py-3">
                      <span className="inline-flex px-2 py-1 rounded-full text-[10.5px] font-medium bg-slate-100 text-slate-600">
                        {isWizardPackage(pkg) ? "Wizard" : "Legacy"}
                      </span>
                    </TableCell>
                    <TableCell className="px-3 py-3 whitespace-normal break-words text-ink-soft">{destination}</TableCell>
                    <TableCell className="px-3 py-3">
                      <span
                          className={`inline-flex px-2 py-1 rounded-full text-[10.5px] font-medium ${
                          STATUS_STYLES[pkg.status] ?? STATUS_STYLES.draft}`
                          }>
                          
                        {statusText}
                      </span>
                    </TableCell>
                    <TableCell className="px-3 py-3 whitespace-normal text-ink-muted">
                      <span className="block">{pkg.created_by ?? "—"}</span>
                      <span className="block text-xs text-ink-subtle mt-0.5">
                        {formatPackageDate(pkg.created_at)}
                      </span>
                    </TableCell>
                    <TableCell className="px-3 py-3 whitespace-normal text-ink-muted">
                      <span className="block">{formatPackageDate(pkg.updated_at)}</span>
                      <span className="block text-xs text-ink-subtle mt-0.5">
                        {formatUpdatedTimeAndName(pkg)}
                      </span>
                    </TableCell>
                    <TableCell className="px-3 py-3">
                      <div className="flex items-center gap-2 text-ink-muted">
                        <Link href={editHref} className="hover:text-ink" title="Open">
                          <Icon name="EyeIcon" size={14} />
                        </Link>
                        {isWizardPackage(pkg) &&
                          <Link href={editHref} className="hover:text-ink" title="Edit">
                            <Icon name="FileText" size={14} />
                          </Link>
                          }
                      </div>
                    </TableCell>
                  </TableRow>);

                })}
            </TableBody>
          </Table>
      </div>
      </>);

  }

  return (
    <>
    <PackageDetailsModal
        pkg={selectedPackage}
        onClose={() => setSelectedPackage(null)} />
      
    <div className="bg-surface rounded-xl border border-line overflow-hidden">
      <Table className="w-full table-fixed text-sm">
          <TableHeader className="bg-surface-muted border-b border-line">
            <TableRow className="text-left text-xs font-semibold text-ink-muted uppercase tracking-wide">
              <TableHead className="px-3 py-2">Package</TableHead>
              <TableHead className="px-3 py-2">Source</TableHead>
              {showSupplier && <TableHead className="px-3 py-2">Supplier</TableHead>}
              <TableHead className="px-3 py-2">Status</TableHead>
              <TableHead className="px-3 py-2">Step</TableHead>
              {showValidity && <TableHead className="px-3 py-2">Validity To</TableHead>}
              <TableHead className="px-3 py-2">Created By</TableHead>
              <TableHead className="px-3 py-2">Last Updated</TableHead>
              <TableHead className="px-3 py-2">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-line">
            {packages.map((pkg) => {
                const editHref = getPackageEditHref(pkg);
                const wizard = isWizardPackage(pkg);

                return (
                  <TableRow key={getPackageRecordKey(pkg)} className="hover:bg-surface-muted/80">
                  <TableCell className="w-[35%] px-3 py-3 whitespace-normal">
                    <PackageNameButton
                      pkg={pkg}
                      onClick={() => setSelectedPackage(pkg)}
                      titleClassName="font-semibold text-ink group-hover:text-brand transition-colors"
                    />
                  </TableCell>
                  <TableCell className="px-3 py-3">
                    <span className="inline-flex px-2 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600">
                      {wizard ? "Wizard" : "Legacy"}
                    </span>
                  </TableCell>
                  {showSupplier &&
                    <TableCell className="px-3 py-3 whitespace-normal break-words text-ink-soft">
                      {pkg.supplier_name || "—"}
                    </TableCell>
                    }
                  <TableCell className="px-3 py-3">
                    <span
                        className={`inline-flex px-2 py-1 rounded-full text-xs font-semibold ${
                        STATUS_STYLES[pkg.status] ?? STATUS_STYLES.draft}`
                        }>
                        
                      {pkg.status.replace("_", " ")}
                    </span>
                  </TableCell>
                  <TableCell className="px-3 py-3 text-ink-soft">{pkg.current_step}/14</TableCell>
                  {showValidity &&
                    <TableCell className="px-3 py-3 whitespace-normal text-ink-soft">
                      {(pkg.supplier_source as { validityTo?: string } | null)?.validityTo || "—"}
                    </TableCell>
                    }
                  <TableCell className="px-3 py-3 whitespace-normal text-ink-soft">
                    <span className="block">{pkg.created_by ?? "—"}</span>
                    <span className="block text-xs text-ink-subtle mt-0.5">
                      {formatPackageDate(pkg.created_at)}
                    </span>
                  </TableCell>
                  <TableCell className="px-3 py-3 whitespace-normal text-ink-muted">
                    <span className="block">{formatPackageDate(pkg.updated_at)}</span>
                    <span className="block text-xs text-ink-subtle mt-0.5">
                      {formatUpdatedTimeAndName(pkg)}
                    </span>
                  </TableCell>
                  <TableCell className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
                    {readOnly && !wizard ?
                      <span className="text-ink-subtle">Legacy</span> :
                      fullActions ?
                      <PackageRowActions
                        pkg={pkg}
                        editHref={editHref}
                        onPackageRemoved={onPackageRemoved}
                        onPackageUpdated={onPackageUpdated} /> :


                      <Link href={editHref} className={actionLinkClass}>
                        {wizard ? "Edit" : "View"}
                      </Link>
                      }
                  </TableCell>
                </TableRow>);

              })}
          </TableBody>
        </Table>
    </div>
    </>);

}
