import { STEPS } from "@/lib/constants";

/**
 * The 14 package steps grouped into short phases.
 *
 * Used by the step rail and the sticky step bar so an editor can see where they
 * are without reading all fourteen rows.
 */
export interface PackageStepPhase {
  key: string;
  label: string;
  hint: string;
  steps: number[];
}

export const PACKAGE_STEP_PHASES: PackageStepPhase[] = [
  {
    key: "source",
    label: "Source & Basics",
    hint: "Where the trip comes from and what it is",
    steps: [1, 2],
  },
  {
    key: "content",
    label: "Content & Media",
    hint: "Photos, day plan, hotels and inclusions",
    steps: [3, 5, 6, 7],
  },
  {
    key: "commercial",
    label: "Pricing & Policy",
    hint: "Costing, seasons and booking terms",
    steps: [4, 8],
  },
  {
    key: "sales",
    label: "Sales Enablement",
    hint: "Consultant view, quote tool and FAQs",
    steps: [9, 10, 11],
  },
  {
    key: "publish",
    label: "Marketing & Publish",
    hint: "Ads assets, SEO and final review",
    steps: [12, 13, 14],
  },
];

export function phaseForStep(step: number): PackageStepPhase {
  return (
    PACKAGE_STEP_PHASES.find((phase) => phase.steps.includes(step)) ??
    PACKAGE_STEP_PHASES[0]
  );
}

export function stepTitle(step: number): string {
  return STEPS.find((item) => item.number === step)?.title ?? `Step ${step}`;
}

/**
 * Next step inside the current phase (its substeps), then the first step of the
 * next phase. Returns null after the final phase.
 */
export function nextStepInFlow(step: number): number | null {
  const phaseIndex = PACKAGE_STEP_PHASES.findIndex((phase) =>
    phase.steps.includes(step)
  );
  if (phaseIndex === -1) {
    return step < STEPS.length ? step + 1 : null;
  }

  const phase = PACKAGE_STEP_PHASES[phaseIndex];
  const indexInPhase = phase.steps.indexOf(step);
  if (indexInPhase < phase.steps.length - 1) {
    return phase.steps[indexInPhase + 1];
  }

  const nextPhase = PACKAGE_STEP_PHASES[phaseIndex + 1];
  return nextPhase ? nextPhase.steps[0] : null;
}

/** 1-based position of a step inside its phase (the main step). */
export function substepForStep(step: number): { index: number; total: number } {
  const phase = phaseForStep(step);
  const index = phase.steps.indexOf(step);
  return { index: index === -1 ? 1 : index + 1, total: phase.steps.length };
}

/** Previous step inside the current phase, then the last step of the prior phase. */
export function previousStepInFlow(step: number): number | null {
  const phaseIndex = PACKAGE_STEP_PHASES.findIndex((phase) =>
    phase.steps.includes(step)
  );
  if (phaseIndex === -1) {
    return step > 1 ? step - 1 : null;
  }

  const phase = PACKAGE_STEP_PHASES[phaseIndex];
  const indexInPhase = phase.steps.indexOf(step);
  if (indexInPhase > 0) {
    return phase.steps[indexInPhase - 1];
  }

  const previousPhase = PACKAGE_STEP_PHASES[phaseIndex - 1];
  return previousPhase ? previousPhase.steps[previousPhase.steps.length - 1] : null;
}

/** Every step in flow order (phase order, then substep order). */
export function stepsInFlow(): number[] {
  return PACKAGE_STEP_PHASES.flatMap((phase) => phase.steps);
}

/** 1-based position of a step in the overall flow (phase order). */
export function flowPosition(step: number): number {
  const index = stepsInFlow().indexOf(step);
  return index === -1 ? step : index + 1;
}

/** e.g. "Step 3 of 14 · Content & Media · Substep 1 of 4" */
export function stepProgressLabel(step: number): string {
  const { index, total } = substepForStep(step);
  return `Step ${step} of ${STEPS.length} · ${phaseForStep(step).label} · Substep ${index} of ${total}`;
}
