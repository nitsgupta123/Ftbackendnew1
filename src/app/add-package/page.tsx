"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import AdminShell from "@/components/layout/AdminShell";
import PageHeader from "@/components/package/PageHeader";
import ProgressCard from "@/components/package/ProgressCard";
import GuideCard from "@/components/package/GuideCard";
import Stepper from "@/components/package/Stepper";
import SupplierForm from "@/components/package/SupplierForm";
import PackageBasicsForm from "@/components/package/PackageBasicsForm";
import MediaFrontendForm from "@/components/package/MediaFrontendForm";
import PricingForm from "@/components/package/PricingForm";
import ItineraryForm from "@/components/package/ItineraryForm";
import HotelsForm from "@/components/package/HotelsForm";
import InclusionsForm from "@/components/package/InclusionsForm";
import BookingPolicyForm from "@/components/package/BookingPolicyForm";
import ConsultantViewForm from "@/components/package/ConsultantViewForm";
import SupplierQuoteTool from "@/components/package/SupplierQuoteTool";
import FrontEndFaqsForm from "@/components/package/FrontEndFaqsForm";
import SalesAdsAssetsForm from "@/components/package/SalesAdsAssetsForm";
import { Skeleton } from "@/components/ui/skeleton";
import { parseDurationDays } from "@/lib/itinerary-days";
import SeoForm from "@/components/package/SeoForm";
import ReviewPublishForm from "@/components/package/ReviewPublishForm";
import PackageAuditCard from "@/components/package/PackageAuditCard";
import UseTemplateModal from "@/components/templates/UseTemplateModal";
import DuplicatePackageModal from "@/components/package/DuplicatePackageModal";
import PackageDetailsModal from "@/components/packages/PackageDetailsModal";
import { PACKAGE_STEP_SAVE_SELECTOR, stepPreviousButtonClass, stepSaveButtonClass } from "@/components/package/step-form-props";
import {
  createPackage,
  duplicatePackage,
  getPackage,
  updatePackage,
} from "@/lib/package-api";
import { applyPackageTemplate } from "@/lib/package-template-api";
import { collectPublishIssues, validatePackageStep } from "@/lib/package-step-validation";
import { PACKAGE_STEP_FIELDS } from "@/lib/package-types";
import type {
  PackageRecord,
  PackageStatus,
  ReviewPublishData,
  UpdatePackageInput,
} from "@/lib/package-types";
import type { SupplierFormValues, PackageBasicsValues } from "@/lib/validation";
import { usePermissions } from "@/components/auth/PermissionsProvider";
import { PACKAGE_STEP_PERMISSION_KEYS } from "@/lib/permission-types";
import { scrollNodeIntoAppView } from "@/lib/app-scroll";
import {
  flowPosition,
  nextStepInFlow,
  phaseForStep,
  previousStepInFlow,
  stepProgressLabel,
  stepTitle,
  substepForStep,
} from "@/components/package/package-step-phases";
import { useStepAutosave } from "@/components/package/use-step-autosave";
import { Icon } from "@/components/ui/icons";

function ReadOnlyStepShell({
  locked,
  onPrevious,
  onContinue,
  canGoBack,
  canGoForward,
  children,
}: {
  locked: boolean;
  onPrevious: () => void;
  onContinue: () => void;
  canGoBack: boolean;
  canGoForward: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const save = root.querySelector<HTMLElement>("[data-package-step-save]");
    const footer = save?.parentElement;
    if (!footer) return;
    footer.toggleAttribute("hidden", locked);
    return () => footer.removeAttribute("hidden");
  }, [locked, children]);

  return (
    <div className="space-y-4">
      {locked && (
        <div className="rounded-lg border border-brand/30 bg-brand-soft px-5 py-4 text-sm leading-relaxed text-brand-ink">
          Read-only. You can view the supplier brochure, Internal Supplier Notes, pricing, and package
          details. You cannot edit them.
        </div>
      )}
      <div
        ref={ref}
        className={
          locked
            ? "pointer-events-none [&_a]:pointer-events-auto [&_.consultant-crm]:pointer-events-auto [&_.consultant-crm]:select-text [&_input]:bg-surface-muted [&_textarea]:bg-surface-muted"
            : undefined
        }
        onBeforeInputCapture={locked ? (event) => event.preventDefault() : undefined}
        onKeyDownCapture={
          locked
            ? (event) => {
                if (event.key === "Tab" || event.key === "Escape") return;
                event.preventDefault();
              }
            : undefined
        }
      >
        {children}
      </div>
      {locked && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface px-6 py-4">
          <button
            type="button"
            onClick={onPrevious}
            disabled={!canGoBack}
            className={`${stepPreviousButtonClass} inline-flex items-center`}
          >
            Previous
          </button>
          <p className="text-xs text-ink-subtle">View only. Nothing on this step is saved.</p>
          <button
            type="button"
            onClick={onContinue}
            disabled={!canGoForward}
            className={`${stepSaveButtonClass} inline-flex items-center`}
          >
            Continue
          </button>
        </div>
      )}
    </div>
  );
}

function addPackageUrl(query = "") {
  const base = process.env.NEXT_PUBLIC_BASE_PATH || "/panel";
  return `${base}/add-package${query ? `?${query}` : ""}`;
}

/** Puts the package id in the address bar while keeping ?step= intact. */
function syncPackageIdParam(id: number) {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams(window.location.search);
  params.set("id", String(id));
  params.delete("tempId");
  window.history.replaceState(null, "", addPackageUrl(params.toString()));
}

/** Short client-side id for drafts that are not saved yet (TMP-XXXXXX). */
function createTempPackageId() {
  const stamp = Date.now().toString(36).toUpperCase().slice(-4);
  const random = Math.random().toString(36).toUpperCase().slice(2, 4);
  return `TMP-${stamp}${random}`;
}

export default function AddPackagePage() {
  const searchParams = useSearchParams();
  const { can } = usePermissions();
  const [currentStep, setCurrentStep] = useState(1);
  const [packageId, setPackageId] = useState<number | null>(null);
  const [tempPackageId, setTempPackageId] = useState<string | null>(null);
  const [packageData, setPackageData] = useState<PackageRecord | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  // Per-step validation problems, surfaced next to the floating step header so the
  // user does not have to scroll back to the sidebar banner (checklist section 6).
  // The step number is stored too, so the panel never shows on a different step.
  const [stepIssueState, setStepIssueState] = useState<{ step: number; issues: string[] } | null>(null);
  // Bumped whenever an error repeats, so the snackbar fires again for identical messages.
  const [errorNoticeTick, setErrorNoticeTick] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  // True when a step form must not mount yet: a form that initialises from
  // `undefined` would overwrite the saved section with empty values on first save.
  const [loadFailed, setLoadFailed] = useState(false);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [duplicateModalOpen, setDuplicateModalOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [isApplyingTemplate, setIsApplyingTemplate] = useState(false);
  const [isDuplicating, setIsDuplicating] = useState(false);
  const [appliedTemplateName, setAppliedTemplateName] = useState<string | null>(null);
  // Opening "Guide & audit" collapses the step rail so the aside stays short.
  const [guideAuditOpen, setGuideAuditOpen] = useState(false);
  // Guide chosen in the aside; shown above the step form it explains.
  const [activeGuide, setActiveGuide] = useState<
    { title: string; step: number; description: string } | null
  >(null);
  const templateAppliedRef = useRef(false);
  const saveDraftOnlyRef = useRef(false);
  const stepPanelRef = useRef<HTMLDivElement>(null);
  const skipInitialStepScroll = useRef(true);
  // Guards the "reload the saved sections before showing a step" fetch, so a slow
  // response can never overwrite newer data (or a save that already landed).
  const refreshTicketRef = useRef(0);

  const breadcrumbs = [
    { label: "Dashboard", href: "/" },
    { label: "Packages", href: "/packages" },
    { label: packageId ? "Edit Package" : "Add Package" },
  ];

  const loadedPackageIdRef = useRef<number | null>(null);

  useEffect(() => {
    const idParam = searchParams.get("id");
    const templateIdParam = searchParams.get("templateId");
    const stepParam = Number(searchParams.get("step"));
    const requestedStep =
      Number.isInteger(stepParam) && stepParam >= 1 && stepParam <= 14
        ? stepParam
        : null;

    // Section edit links use ?step=N — always open that form when present.
    if (requestedStep != null) {
      queueMicrotask(() => setCurrentStep(requestedStep));
    }

    if (idParam) {
      const id = Number(idParam);
      if (Number.isNaN(id)) return;
      // Avoid duplicate fetches (e.g. Strict Mode) that re-stamp packageData and wipe in-progress step edits.
      if (loadedPackageIdRef.current === id) return;
      loadedPackageIdRef.current = id;

      queueMicrotask(() => {
        setIsLoading(true);
        setLoadFailed(false);
        getPackage(id)
          .then((result) => {
            if (result.package) {
              setPackageId(result.package.id);
              setPackageData(result.package);
              setCurrentStep(requestedStep ?? (result.package.current_step || 1));
            }
          })
          .catch((error) => {
            loadedPackageIdRef.current = null;
            setLoadFailed(true);
            setSaveError(error instanceof Error ? error.message : "Failed to load package");
          })
          .finally(() => setIsLoading(false));
      });
      return;
    }

    if (templateIdParam && !idParam && !templateAppliedRef.current) {
      const templateId = Number(templateIdParam);
      if (!Number.isInteger(templateId) || templateId <= 0) return;

      templateAppliedRef.current = true;
      queueMicrotask(() => {
        void applyTemplateToNewPackage(templateId);
      });
    }
  }, [searchParams]);

  // Auto-generate a temporary package id for brand-new drafts so the address bar
  // always carries an identifier you can reopen (even after logging out) before
  // the package is saved and gets a real database id.
  useEffect(() => {
    if (packageId) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("id") || params.get("templateId")) return;

    const existing = params.get("tempId");
    if (existing) {
      setTempPackageId(existing);
      return;
    }

    const generated = createTempPackageId();
    setTempPackageId(generated);
    params.set("tempId", generated);
    window.history.replaceState(null, "", addPackageUrl(params.toString()));
  }, [packageId]);

  // Keep the package id in the URL (e.g. ?id=123&step=7) so the same draft can be
  // reopened quickly after a logout instead of hunting for it in the package list.
  useEffect(() => {
    if (!packageId) return;
    setTempPackageId(null);
    const currentId = new URLSearchParams(window.location.search).get("id");
    if (currentId === String(packageId)) return;
    syncPackageIdParam(packageId);
  }, [packageId]);

  async function applyTemplateToNewPackage(templateId: number) {
    setIsApplyingTemplate(true);
    setSaveError(null);
    setSaveSuccess(null);

    try {
      const result = await applyPackageTemplate(templateId);
      const createPayload = {
        ...result.payload,
        current_step: result.current_step,
      };

      const created = await createPackage(createPayload);
      const saved = created.package;
      if (!saved) {
        throw new Error("No package returned from API");
      }

      setPackageId(saved.id);
      setPackageData(saved);
      setCurrentStep(saved.current_step || result.current_step);
      setAppliedTemplateName(result.template.name);
      setSaveSuccess(`Template "${result.template.name}" applied — start at step ${result.current_step}`);
      syncPackageIdParam(saved.id);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Failed to apply template");
    } finally {
      setIsApplyingTemplate(false);
    }
  }

  const canAccessStep = (step: number) => {
    const key = PACKAGE_STEP_PERMISSION_KEYS[step];
    if (!key) return true;
    return can(key, "view");
  };

  const canEditStep = (step: number) => {
    const key = PACKAGE_STEP_PERMISSION_KEYS[step];
    if (!key) return true;
    return can(key, "edit");
  };

  /** Per-step validation hints; a section that was never saved counts as incomplete. */
  const stepIssues = (step: number): string[] => {
    const field = PACKAGE_STEP_FIELDS[step];
    if (!field) return [];
    const section = packageData ? packageData[field] : null;
    if (section === null || section === undefined) {
      return ["This step has not been saved yet"];
    }
    // Itinerary completeness depends on the duration set in Package Basics.
    return validatePackageStep(step, section, {
      packageDays: parseDurationDays(packageData?.package_basics?.days),
    });
  };

  const incompleteSteps = Array.from({ length: 14 }, (_, index) => index + 1)
    .map((step) => ({ step, title: stepTitle(step), issues: stepIssues(step) }))
    .filter((entry) => entry.issues.length > 0);

  // ?disable=1 turns the per-step validation hints off for QA walkthroughs.
  const stepGatingDisabled = searchParams.get("disable") === "1";

  /**
   * Draft-friendly navigation: steps never lock. Incomplete earlier steps are
   * reported as warnings, and publishing stays blocked until they are complete.
   */
  const notifyIncompleteSteps = (
    target: number,
    blocking: typeof incompleteSteps
  ) => {
    const preview = blocking
      .slice(0, 3)
      .map((entry) => `Step ${entry.step} — ${entry.title}`)
      .join(" • ");
    const more = blocking.length > 3 ? ` (+${blocking.length - 3} more)` : "";
    setSaveError(null);
    toast.warning(`Step ${target} is open. Still incomplete: ${preview}${more}`, {
      id: "package-step-warning",
      description:
        "Your saved information is kept. Publish stays blocked until these steps are complete.",
      duration: 6000,
    });
  };

  // Every error and success banner also surfaces as a snackbar.
  useEffect(() => {
    if (saveError) toast.error(saveError, { id: "package-error" });
  }, [saveError, errorNoticeTick]);

  useEffect(() => {
    if (saveSuccess) toast.success(saveSuccess, { id: "package-success" });
  }, [saveSuccess]);

  const autosaveScopeKey = packageId ? `pkg-${packageId}` : "new";
  const autosave = useStepAutosave({
    containerRef: stepPanelRef,
    scopeKey: autosaveScopeKey,
    step: currentStep,
    enabled: canEditStep(currentStep),
  });

  const autosaveTime = autosave.savedAt
    ? new Date(autosave.savedAt).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  const handleRestoreAutosave = () => {
    const applied = autosave.restore();
    setSaveError(null);
    setSaveSuccess(
      applied > 0
        ? `Restored ${applied} autosaved field${applied === 1 ? "" : "s"} on step ${currentStep}`
        : "Nothing new to restore on this step."
    );
  };

  const handleClearAutosave = () => {
    autosave.discard();
    setSaveSuccess(null);
  };

  /**
   * Re-reads the package right before a step is shown, so Previous always paints
   * what is actually stored in MySQL (a step form initialises from `packageData`,
   * and a stale snapshot used to leave earlier steps blank after a save).
   */
  const refreshSavedPackage = async (id: number) => {
    const ticket = refreshTicketRef.current + 1;
    refreshTicketRef.current = ticket;
    try {
      const result = await getPackage(id);
      // A save or a newer navigation already replaced the state.
      if (ticket !== refreshTicketRef.current) return;
      if (result.package) setPackageData(result.package);
    } catch {
      // A failed refresh must never block navigation: the step keeps what it has.
    }
  };

  const goToStep = (step: number, options?: { force?: boolean; skipRefresh?: boolean }) => {
    if (!canAccessStep(step)) {
      setSaveError("You do not have permission to view this module.");
      return;
    }
    // Steps never lock: drafts can move freely and incomplete earlier steps are
    // surfaced as warnings (?disable=1 silences the hints). Publishing stays blocked.
    if (
      !options?.force &&
      !stepGatingDisabled &&
      flowPosition(step) > flowPosition(currentStep)
    ) {
      const targetPosition = flowPosition(step);
      const blocking = incompleteSteps.filter(
        (entry) => flowPosition(entry.step) < targetPosition
      );
      if (blocking.length > 0) {
        notifyIncompleteSteps(step, blocking);
      }
    }
    if (step !== currentStep) {
      autosave.flush();
      // Pull the saved sections again so every step shows its stored values.
      if (packageId && !options?.skipRefresh && !isSaving) {
        void refreshSavedPackage(packageId);
      }
    }
    setCurrentStep(step);
    const params = new URLSearchParams(window.location.search);
    params.set("step", String(step));
    window.history.replaceState(null, "", addPackageUrl(params.toString()));
  };

  const scrollStepToTop = () => {
    scrollNodeIntoAppView(stepPanelRef.current, 16);
  };

  useLayoutEffect(() => {
    if (skipInitialStepScroll.current) {
      skipInitialStepScroll.current = false;
      return;
    }
    scrollStepToTop();
    const frame = window.requestAnimationFrame(scrollStepToTop);
    return () => window.cancelAnimationFrame(frame);
  }, [currentStep]);

  /** Scrolls the step panel to the first field flagged as invalid. */
  const focusFirstStepIssue = () => {
    if (typeof window === "undefined") return;
    window.requestAnimationFrame(() => {
      const panel = stepPanelRef.current;
      const target =
        panel?.querySelector<HTMLElement>('[aria-invalid="true"]') ??
        panel?.querySelector<HTMLElement>("[data-step-issue]") ??
        panel;
      if (!target) return;
      const top = target.getBoundingClientRect().top + window.scrollY - 140;
      window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
      if (typeof target.focus === "function") target.focus({ preventScroll: true });
    });
  };

  const persistPackage = async (
    step: number,
    payload: UpdatePackageInput,
    nextStep?: number
  ) => {
    if (!canEditStep(step)) {
      setSaveError("You do not have permission to edit this module.");
      saveDraftOnlyRef.current = false;
      return false;
    }
    const draftOnly = saveDraftOnlyRef.current;
    saveDraftOnlyRef.current = false;
    const effectiveNextStep = draftOnly ? undefined : nextStep;

    // Saving and completing are separate concerns: Save & Continue always persists the
    // data (drafts are allowed to be incomplete) and only flags what is still missing.
    // Publishing, not navigation, is what stays blocked until everything is complete.
    let stepWarnings: string[] = [];
    if (!draftOnly) {
      const sectionField = PACKAGE_STEP_FIELDS[step];
      const sectionData =
        sectionField && typeof payload === "object" && payload !== null
          ? (payload as unknown as Record<string, unknown>)[sectionField]
          : undefined;
      stepWarnings = stepGatingDisabled
        ? []
        : validatePackageStep(step, sectionData, {
            packageDays: parseDurationDays(packageData?.package_basics?.days),
          });
      setStepIssueState(
        stepWarnings.length > 0 ? { step, issues: stepWarnings } : null
      );
    }

    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(null);
    // Any reload still in flight is now out of date — its response must not win.
    refreshTicketRef.current += 1;

    // Publishing needs every required section, so unfinished work stays a draft.
    let publishIssues: string[] = [];
    let payloadForSave = payload;
    if (payload.status === "published") {
      const merged: Record<string, unknown> = {
        ...((packageData ?? {}) as unknown as Record<string, unknown>),
        ...(payload as unknown as Record<string, unknown>),
      };
      publishIssues = collectPublishIssues(merged);
      if (publishIssues.length > 0) {
        // Keep the draft honest: no publish timestamp on an unfinished package.
        payloadForSave = {
          ...payload,
          status: "draft",
          review_publish: payload.review_publish
            ? {
                ...payload.review_publish,
                publishedAt: null,
                submitAction: "save" as const,
              }
            : payload.review_publish,
        };
      }
    }

    try {
      const updatePayload: UpdatePackageInput = {
        ...payloadForSave,
        ...(draftOnly ? { status: "draft" } : {}),
        current_step: effectiveNextStep ?? step,
      };

      const result = packageId
        ? await updatePackage(packageId, updatePayload)
        : await createPackage(updatePayload);

      const saved = result.package;
      if (!saved) {
        throw new Error("No package returned from API");
      }

      setPackageData(saved);

      if (!packageId) {
        setPackageId(saved.id);
        syncPackageIdParam(saved.id);
      }

      if (publishIssues.length > 0) {
        const preview = publishIssues.slice(0, 3).join(" • ");
        const more =
          publishIssues.length > 3 ? ` (+${publishIssues.length - 3} more)` : "";
        setSaveSuccess(null);
        setSaveError(
          `Not published — saved as a draft. ${preview}${more}`
        );
      } else if (stepWarnings.length > 0) {
        // The data is saved; the step is simply not complete yet.
        const preview = stepWarnings.slice(0, 3).join(" • ");
        const more =
          stepWarnings.length > 3 ? ` (+${stepWarnings.length - 3} more)` : "";
        setSaveSuccess(
          `Step ${step} saved as a draft — still incomplete: ${preview}${more}`
        );
      } else {
        const phaseLabel = phaseForStep(step).label;
        const sub = substepForStep(step);
        setSaveSuccess(
          draftOnly
            ? `Draft saved — ${phaseLabel} · substep ${sub.index} of ${sub.total} (step ${step})`
            : `Step ${step} saved to fz.add_package — ${phaseLabel} · substep ${sub.index} of ${sub.total}`
        );
      }

      // The step is now in the API, so the local snapshot is no longer needed.
      if (step === currentStep) {
        autosave.discard();
      }

      if (effectiveNextStep) {
        goToStep(effectiveNextStep, { force: true, skipRefresh: true });
      }
      return true;
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Failed to save package");
      // Force the snackbar to fire again when the same failure repeats.
      setErrorNoticeTick((tick) => tick + 1);
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const saveStepAndContinue = async (step: number, data?: unknown) => {
    const field = PACKAGE_STEP_FIELDS[step];
    const payload: UpdatePackageInput = field && data !== undefined ? { [field]: data } : {};
    // Move to the next substep inside the current phase first (e.g. Media →
    // Itinerary → Hotels → Inclusions) before leaving for the next phase.
    const nextStep = nextStepInFlow(step) ?? undefined;
    return persistPackage(step, payload, nextStep);
  };

  const handleStepClick = (step: number) => {
    goToStep(step);
  };

  const handleStatusChange = async (status: PackageStatus) => {
    if (!packageId) {
      setSaveError("Save the package once before changing status.");
      return;
    }
    if (!canEditStep(currentStep)) {
      setSaveError("You do not have permission to edit this module.");
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(null);
    try {
      const result = await updatePackage(packageId, { status });
      if (!result.package) {
        throw new Error("No package returned from API");
      }
      setPackageData(result.package);
      setSaveSuccess(`Status updated to ${status.replaceAll("_", " ")}`);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Failed to update status");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!canEditStep(currentStep)) {
      setSaveError("You do not have permission to edit this module.");
      return;
    }

    saveDraftOnlyRef.current = true;
    const saveButton = document.querySelector<HTMLButtonElement>(
      PACKAGE_STEP_SAVE_SELECTOR
    );

    if (saveButton && !saveButton.disabled) {
      saveButton.click();
      window.setTimeout(() => {
        if (saveDraftOnlyRef.current) {
          saveDraftOnlyRef.current = false;
        }
      }, 800);
      return;
    }

    saveDraftOnlyRef.current = false;
    await persistPackage(currentStep, { status: "draft" });
  };

  const handlePreview = () => {
    if (!packageData) {
      setSaveError("Save at least one step before preview.");
      return;
    }
    setSaveError(null);
    setPreviewOpen(true);
  };

  const handleDuplicateExisting = async (source: PackageRecord) => {
    setIsDuplicating(true);
    setSaveError(null);
    setSaveSuccess(null);
    try {
      const result = await duplicatePackage(source);
      const saved = result.package;
      if (!saved) {
        throw new Error("No package returned from API");
      }
      setDuplicateModalOpen(false);
      setPackageId(saved.id);
      setPackageData(saved);
      setCurrentStep(saved.current_step || 1);
      setAppliedTemplateName(null);
      setSaveSuccess(`Duplicated "${source.package_title || "package"}" as a new draft`);
      syncPackageIdParam(saved.id);
      window.requestAnimationFrame(scrollStepToTop);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Failed to duplicate package");
    } finally {
      setIsDuplicating(false);
    }
  };

  const handleSupplierNext = async (data: SupplierFormValues) => {
    await persistPackage(1, { supplier_source: data }, 2);
  };

  const handlePackageBasicsNext = async (data: PackageBasicsValues) => {
    await persistPackage(2, {
      package_basics: data,
      package_title: data.packageTitle,
      slug: data.slug,
    }, 3);
  };

  const handleReviewPublish = async (data: ReviewPublishData) => {
    if (data.submitAction === "save") {
      await saveStepAndContinue(14, data);
      return;
    }

    const status =
      data.submitAction === "publish" ? "published" : "pending_review";

    await persistPackage(
      14,
      {
        review_publish: data,
        status,
      },
      undefined
    );
  };

  const handlePrevious = () => {
    const previous = previousStepInFlow(currentStep);
    if (previous != null) {
      goToStep(previous);
    }
  };

  // A package opened by ?id= must finish loading before any step form mounts,
  // otherwise the form starts empty and the first save wipes the stored section
  // (the "pricing and FAQs reset on Save & Continue" report).
  const urlPackageId = Number(searchParams.get("id"));
  const awaitingPackageLoad =
    Number.isInteger(urlPackageId) &&
    urlPackageId > 0 &&
    packageData === null &&
    !loadFailed;

  const renderStepForm = () => {
    if (awaitingPackageLoad) {
      return (
        <div
          className="space-y-4 rounded-[20px] border border-line bg-surface p-6"
          aria-busy="true"
          aria-live="polite"
        >
          <span className="sr-only">Loading package details…</span>
          <Skeleton className="h-7 w-1/3" />
          <Skeleton className="h-4 w-2/3" />
          <div className="space-y-3 pt-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-10 w-1/2" />
          </div>
        </div>
      );
    }
    switch (currentStep) {
      case 1:
        return (
          <SupplierForm
            initialData={packageData?.supplier_source ?? undefined}
            onNext={handleSupplierNext}
            onPrevious={handlePrevious}
            isSaving={isSaving}
            skipValidation={stepGatingDisabled}
          />
        );
      case 2:
        return (
          <PackageBasicsForm
            initialData={packageData?.package_basics ?? undefined}
            onNext={handlePackageBasicsNext}
            onPrevious={handlePrevious}
            isSaving={isSaving}
            skipValidation={stepGatingDisabled}
          />
        );
      case 3:
        return (
          <MediaFrontendForm
            initialData={packageData?.media_frontend ?? undefined}
            onNext={(data) => saveStepAndContinue(3, data)}
            onPrevious={handlePrevious}
            isSaving={isSaving}
          />
        );
      case 4:
        return (
          <PricingForm
            initialData={packageData?.pricing ?? undefined}
            onNext={(data) => saveStepAndContinue(4, data)}
            onPrevious={handlePrevious}
            isSaving={isSaving}
          />
        );
      case 5:
        return (
          <ItineraryForm
            initialData={packageData?.itinerary ?? undefined}
            packageDurationDays={packageData?.package_basics?.days}
            packageId={packageData?.id ?? packageId}
            onNext={(data) => saveStepAndContinue(5, data)}
            onPrevious={handlePrevious}
            isSaving={isSaving}
          />
        );
      case 6:
        return (
          <HotelsForm
            initialData={packageData?.hotels ?? undefined}
            onNext={(data) => saveStepAndContinue(6, data)}
            onPrevious={handlePrevious}
            isSaving={isSaving}
          />
        );
      case 7:
        return (
          <InclusionsForm
            initialData={packageData?.inclusions ?? undefined}
            legacyImportantInfo={packageData?.package_basics?.importantInfo}
            onNext={(data) => saveStepAndContinue(7, data)}
            onPrevious={handlePrevious}
            isSaving={isSaving}
          />
        );
      case 8:
        return (
          <BookingPolicyForm
            initialData={packageData?.booking_policy ?? undefined}
            onNext={(data) => saveStepAndContinue(8, data)}
            onPrevious={handlePrevious}
            isSaving={isSaving}
          />
        );
      case 9:
        return (
          <ConsultantViewForm
            initialData={packageData?.consultant_view ?? undefined}
            packageRecord={packageData}
            onNext={(data) => saveStepAndContinue(9, data)}
            onPrevious={handlePrevious}
            isSaving={isSaving}
          />
        );
      case 10:
        return (
          <SupplierQuoteTool
            initialData={packageData?.supplier_quote_tool ?? undefined}
            supplierSource={packageData?.supplier_source ?? undefined}
            packageId={packageData?.id ?? null}
            packageTitle={
              packageData?.package_basics?.packageTitle ||
              packageData?.package_title ||
              ""
            }
            destination={
              [
                packageData?.package_basics?.countriesCovered,
                packageData?.package_basics?.citiesOrRegions,
              ]
                .filter(Boolean)
                .join(" · ") || ""
            }
            onNext={(data) => saveStepAndContinue(10, data)}
            onPrevious={handlePrevious}
            isSaving={isSaving}
          />
        );
      case 11:
        return (
          <FrontEndFaqsForm
            initialData={packageData?.frontend_faqs ?? undefined}
            onNext={(data) => saveStepAndContinue(11, data)}
            onPrevious={handlePrevious}
            isSaving={isSaving}
          />
        );
      case 12:
        return (
          <SalesAdsAssetsForm
            initialData={packageData?.sales_ads_assets ?? undefined}
            packageData={packageData}
            onNext={(data) => saveStepAndContinue(12, data)}
            onPrevious={handlePrevious}
            isSaving={isSaving}
          />
        );
      case 13:
        return (
          <SeoForm
            initialData={packageData?.seo ?? undefined}
            onNext={(data) => saveStepAndContinue(13, data)}
            onPrevious={handlePrevious}
            isSaving={isSaving}
          />
        );
      case 14:
        return (
          <ReviewPublishForm
            initialData={packageData?.review_publish ?? undefined}
            packageData={packageData}
            onNext={handleReviewPublish}
            onPrevious={handlePrevious}
            onPreview={handlePreview}
            isSaving={isSaving}
          />
        );
      default:
        return null;
    }
  };

  return (
    <>
    <AdminShell breadcrumbs={breadcrumbs}>
          <PageHeader
            currentStep={currentStep}
            packageTitle={packageData?.package_title}
            isEditing={Boolean(packageId)}
            status={packageData?.status ?? "draft"}
            isSaving={isSaving || isDuplicating || isApplyingTemplate}
            onUseTemplate={() => setTemplateModalOpen(true)}
            onDuplicate={() => setDuplicateModalOpen(true)}
            onPreview={handlePreview}
            onSaveDraft={() => void handleSaveDraft()}
            onStatusChange={(status) => void handleStatusChange(status)}
          />

          {(saveError || saveSuccess || packageId || tempPackageId || isSaving || isLoading || isApplyingTemplate || appliedTemplateName) && (
            <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
              {isLoading && (
                <span className="text-ink-muted">Loading package from API...</span>
              )}
              {isApplyingTemplate && (
                <span className="text-ink-muted">Applying template and creating package...</span>
              )}
              {appliedTemplateName && !isApplyingTemplate && (
                <span className="px-3 py-1.5 rounded-lg bg-brand/10 text-brand font-medium border border-brand/20">
                  Template: {appliedTemplateName}
                </span>
              )}
              {packageId ? (
                <span className="px-3 py-1.5 rounded-lg bg-success-soft text-success font-medium border border-emerald-100">
                  Package ID: {packageId}
                </span>
              ) : tempPackageId ? (
                <span
                  className="px-3 py-1.5 rounded-lg bg-surface-muted text-ink-muted font-medium border border-line"
                  title="Temporary id for this unsaved draft — it is kept in the URL so you can reopen it before saving."
                >
                  Temp ID: {tempPackageId}
                </span>
              ) : null}
              {stepGatingDisabled && (
                <span
                  className="px-3 py-1.5 rounded-lg bg-warning-soft text-warning font-medium border border-amber-100"
                  title="?disable=1 is set, so every step can be opened even when earlier steps are incomplete."
                >
                  Step lock off
                </span>
              )}
              {isSaving && (
                <span className="text-ink-muted">Saving to fz.add_package...</span>
              )}
              {saveSuccess && !isSaving && (
                <span className="px-3 py-1.5 rounded-lg bg-info-soft text-info border border-blue-100">
                  {saveSuccess}
                </span>
              )}
              {saveError && (
                <span className="px-3 py-1.5 rounded-lg bg-danger-soft text-danger border border-red-100">
                  {saveError}
                </span>
              )}
            </div>
          )}

          <div className="flex flex-col gap-6 xl:flex-row">
            <aside className="w-full flex-shrink-0 xl:w-[300px]">
              <div className="lg:sticky lg:top-2 space-y-2">
                <ProgressCard currentStep={currentStep} />
                <div
                  className={`grid transition-all duration-300 ease-in-out ${
                    guideAuditOpen ? "invisible grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100"
                  }`}
                  aria-hidden={guideAuditOpen}
                >
                  <div className="min-h-0 overflow-hidden">
                    <Stepper
                      currentStep={currentStep}
                      onStepClick={handleStepClick}
                      canAccessStep={(step) => canAccessStep(step)}
                    />
                  </div>
                </div>
                <details
                  className="group rounded-[16px] border border-line bg-surface px-4 py-3"
                  open={guideAuditOpen}
                  onToggle={(event) => setGuideAuditOpen(event.currentTarget.open)}
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-ink">
                    Guide &amp; audit
                    <Icon
                      name="ChevronDown"
                      size={14}
                      className="text-ink-subtle transition-transform group-open:rotate-180"
                    />
                  </summary>
                  <div className="mt-3 space-y-3">
                    <PackageAuditCard packageData={packageData} />
                    <GuideCard
                      onGuideClick={(step, title, description) => {
                        setActiveGuide({ step, title, description });
                        handleStepClick(step);
                      }}
                    />
                  </div>
                </details>
              </div>
            </aside>

            <div
              ref={stepPanelRef}
              className={`package-step-panel min-w-0 flex-1 [overflow-anchor:none]${currentStep === 1 ? " is-first-step" : ""}`}
            >
              <div
                data-package-sticky
                className="sticky top-0 z-20 mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-line bg-surface/95 px-3 py-2 shadow-sm backdrop-blur"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-subtle">
                    {stepProgressLabel(currentStep)}
                  </p>
                  <p className="truncate text-sm font-semibold text-ink">
                    {stepTitle(currentStep)}
                  </p>
                </div>

                <div className="ml-auto flex flex-wrap items-center gap-2">
                  {autosaveTime && (
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-2.5 py-1 text-[11px] font-medium text-success"
                      title="Fields on this step are copied to a local draft every 10 seconds"
                    >
                      <Icon name="Check" size={11} />
                      Autosaved {autosaveTime}
                    </span>
                  )}
                  {autosave.hasSnapshot && (
                    <>
                      <button
                        type="button"
                        onClick={handleRestoreAutosave}
                        className="inline-flex items-center gap-1.5 rounded-full border border-line-strong px-2.5 py-1 text-[11px] font-semibold text-ink-soft transition-colors hover:border-brand hover:text-brand"
                      >
                        <Icon name="Clock" size={11} />
                        Restore
                      </button>
                      <button
                        type="button"
                        onClick={handleClearAutosave}
                        title="Clear the local autosave for this step"
                        className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-line-strong text-ink-subtle transition-colors hover:border-danger hover:text-danger"
                      >
                        <Icon name="X" size={11} />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={handlePrevious}
                    disabled={previousStepInFlow(currentStep) === null}
                    title="Previous step"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] border border-line-strong text-ink-soft transition-colors hover:border-brand hover:text-brand disabled:opacity-40 disabled:hover:border-line-strong disabled:hover:text-ink-soft"
                  >
                    <Icon name="ChevronLeft" size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => goToStep(nextStepInFlow(currentStep) ?? currentStep)}
                    disabled={nextStepInFlow(currentStep) === null}
                    title="Next step (without saving)"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] border border-line-strong text-ink-soft transition-colors hover:border-brand hover:text-brand disabled:opacity-40 disabled:hover:border-line-strong disabled:hover:text-ink-soft"
                  >
                    <Icon name="ChevronRight" size={14} />
                  </button>
                </div>

                {stepIssueState && stepIssueState.step === currentStep && stepIssueState.issues.length > 0 && (
                  <div className="w-full rounded-[8px] border border-warning/40 bg-warning-soft px-3 py-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-warning">
                      Saved as a draft — this step is not complete
                    </p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs leading-relaxed text-ink-soft">
                      {stepIssueState.issues.slice(0, 4).map((issue) => (
                        <li key={issue}>{issue}</li>
                      ))}
                      {stepIssueState.issues.length > 4 && (
                        <li>+{stepIssueState.issues.length - 4} more</li>
                      )}
                    </ul>
                    <button
                      type="button"
                      onClick={focusFirstStepIssue}
                      className="mt-1.5 text-xs font-semibold text-brand underline"
                    >
                      Go to the field that needs fixing
                    </button>
                  </div>
                )}
              </div>

              {activeGuide && activeGuide.step === currentStep && (
                <div className="mb-3 rounded-lg border border-brand/30 bg-brand-soft px-4 py-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-ink">
                        {activeGuide.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
                        {activeGuide.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveGuide(null)}
                      title="Hide guide"
                      aria-label="Hide guide"
                      className="inline-flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border border-brand/30 text-brand-ink transition-colors hover:border-danger hover:text-danger"
                    >
                      <Icon name="X" size={11} />
                    </button>
                  </div>
                </div>
              )}

              <div className="pb-8 transition-all duration-300 ease-in-out">
                <ReadOnlyStepShell
                  locked={!canEditStep(currentStep)}
                  canGoBack={previousStepInFlow(currentStep) !== null}
                  canGoForward={nextStepInFlow(currentStep) !== null}
                  onPrevious={handlePrevious}
                  onContinue={() => {
                    const next = nextStepInFlow(currentStep);
                    if (next != null && canAccessStep(next)) {
                      goToStep(next);
                      return;
                    }
                    for (let step = currentStep + 1; step <= 14; step += 1) {
                      if (canAccessStep(step)) {
                        goToStep(step);
                        return;
                      }
                    }
                  }}
                >
                  {renderStepForm()}
                </ReadOnlyStepShell>
              </div>
            </div>
          </div>
    </AdminShell>

      <UseTemplateModal
        open={templateModalOpen}
        onClose={() => setTemplateModalOpen(false)}
        applying={isApplyingTemplate}
        onApply={async (templateId) => {
          setTemplateModalOpen(false);
          await applyTemplateToNewPackage(templateId);
        }}
      />

      <DuplicatePackageModal
        open={duplicateModalOpen}
        onClose={() => setDuplicateModalOpen(false)}
        duplicating={isDuplicating}
        onDuplicate={handleDuplicateExisting}
      />

      {previewOpen && packageData && (
        <PackageDetailsModal
          pkg={packageData}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </>
  );
}
