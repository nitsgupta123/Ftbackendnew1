"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/ui/icons";
import { listPackages } from "@/lib/package-api";
import type { PackageRecord } from "@/lib/package-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { phaseForStep, substepForStep } from "./package-step-phases";

interface DuplicatePackageModalProps {
  open: boolean;
  onClose: () => void;
  duplicating?: boolean;
  onDuplicate: (pkg: PackageRecord) => Promise<void>;
}

export default function DuplicatePackageModal({
  open,
  onClose,
  duplicating = false,
  onDuplicate,
}: DuplicatePackageModalProps) {
  const [packages, setPackages] = useState<PackageRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!open) return;

    queueMicrotask(() => {
      setLoading(true);
      setError(null);
      setSelectedId(null);
      setSearch("");
      listPackages()
        .then((result) =>
          setPackages(result.packages.filter((pkg) => pkg.status !== "deleted"))
        )
        .catch((err) =>
          setError(err instanceof Error ? err.message : "Failed to load packages")
        )
        .finally(() => setLoading(false));
    });
  }, [open]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return packages;
    return packages.filter((pkg) => {
      const title = (pkg.package_title ?? "").toLowerCase();
      const slug = (pkg.slug ?? "").toLowerCase();
      return title.includes(q) || slug.includes(q) || String(pkg.id).includes(q);
    });
  }, [packages, search]);

  if (!open) return null;

  async function handleDuplicate() {
    const selected = packages.find((pkg) => pkg.id === selectedId);
    if (!selected) return;
    await onDuplicate(selected);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 cursor-default border-0 bg-black/40"
        aria-label="Close"
        onClick={() => {
          if (!duplicating) onClose();
        }}
      />

      <div className="relative flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-xl">
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-ink">Duplicate Existing Package</h2>
            <p className="mt-0.5 text-sm text-ink-muted">
              Copy an existing wizard package into a new draft
            </p>
          </div>
          <Button variant="outline"
            type="button"
            onClick={onClose}
            disabled={duplicating}
            className="rounded-lg p-1 text-ink-subtle hover:bg-surface-muted hover:text-ink-soft"
          >
            <Icon name="X" size={20} />
          </Button>
        </div>

        <div className="border-b border-line px-6 py-3">
          <div className="flex h-10 items-center gap-2 rounded-xl border border-line px-3">
            <Icon name="Search" size={14} className="shrink-0 text-ink-subtle" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, slug, or ID..."
              className="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-sm shadow-none focus-visible:ring-0"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {loading && <p className="text-sm text-ink-muted">Loading packages...</p>}
          {error && (
            <p className="rounded-lg border border-red-100 bg-danger-soft px-3 py-2 text-sm text-danger">
              {error}
            </p>
          )}
          {!loading && !error && filtered.length === 0 && (
            <p className="text-sm text-ink-muted">No packages found to duplicate.</p>
          )}
          <div className="space-y-2">
            {filtered.map((pkg) => {
              const selected = selectedId === pkg.id;
              return (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => setSelectedId(pkg.id)}
                  className={`w-full rounded-xl border px-4 py-3 text-left transition-colors ${
                    selected
                      ? "border-brand bg-brand/5"
                      : "border-line hover:border-line-strong hover:bg-surface-muted"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">
                        {pkg.package_title || "Untitled package"}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-ink-muted">
                        ID {pkg.id}
                        {pkg.slug ? ` · /${pkg.slug}` : ""}
                        {` · Step ${pkg.current_step || 1} · ${phaseForStep(pkg.current_step || 1).label} (${substepForStep(pkg.current_step || 1).index}/${substepForStep(pkg.current_step || 1).total})`}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-surface-muted px-2 py-0.5 text-[9.5px] font-medium tracking-wide text-ink-soft uppercase">
                      {pkg.status.replaceAll("_", " ")}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-line px-6 py-4">
          <Button
            type="button"
            variant="destructive"
            onClick={onClose}
            disabled={duplicating}
            className="h-10 rounded-xl px-4 text-sm"
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => void handleDuplicate()}
            disabled={!selectedId || duplicating}
            className="h-10 rounded-xl bg-navy px-4 text-sm font-medium text-white hover:bg-navy/90 disabled:opacity-50"
          >
            {duplicating ? "Duplicating..." : "Duplicate as Draft"}
          </Button>
        </div>
      </div>
    </div>
  );
}
