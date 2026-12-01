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
