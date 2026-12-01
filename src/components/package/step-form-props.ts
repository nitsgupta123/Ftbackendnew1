export interface StepFormBaseProps {
  isSaving?: boolean;
}

export function saveButtonLabel(isSaving?: boolean) {
  return isSaving ? "Saving..." : "Save & continue";
}

const stepNavButtonClass =
  "step-nav-button h-10 gap-2 px-5 text-sm font-semibold rounded-[8px]";

/** Steps always show Previous + Save together, so Previous uses the lighter
 *  blue shade instead of matching the primary save button. */
export const stepPreviousButtonClass = `${stepNavButtonClass} step-nav-button-secondary`;
export const stepSaveButtonClass = stepNavButtonClass;

/** Header "Save Draft" clicks the current step's primary save control. */
export const PACKAGE_STEP_SAVE_SELECTOR = "[data-package-step-save]";
