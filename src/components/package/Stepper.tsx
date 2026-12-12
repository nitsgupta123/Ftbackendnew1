"use client";

import { useState } from "react";
import { Icon } from "../ui/icons";
import { STEPS } from "@/lib/constants";
import { PACKAGE_STEP_PHASES, flowPosition, phaseForStep, substepForStep } from "./package-step-phases";

interface StepperProps {
  currentStep: number;
  onStepClick?: (step: number) => void;
  canAccessStep?: (step: number) => boolean;
}

/**
 * Compact, phase-grouped step rail.
 *
 * Only the phase holding the current step is expanded by default, so the rail
 * stays short and the step form keeps the screen space.
 */
export default function Stepper({
  currentStep = 1,
  onStepClick,
  canAccessStep,
}: StepperProps) {
  // Phases are open by default when they hold the current step; a click stores
  // an explicit override so the rail stays short without an effect.
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const currentPhase = phaseForStep(currentStep);
  const currentSubstep = substepForStep(currentStep);

  const togglePhase = (key: string, open: boolean) => {
    setOverrides((previous) => ({ ...previous, [key]: !open }));
  };

  return (
    <div className="rounded-[16px] border border-line bg-surface p-2.5">
      <div className="flex items-center justify-between px-1.5 pb-2">
        <h3 className="text-sm font-semibold text-ink">Steps</h3>
        <span
          className="text-xs font-medium text-ink-subtle"
          title={`${currentPhase.label} — substep ${currentSubstep.index} of ${currentSubstep.total}`}
        >
          {currentStep} / {STEPS.length} · {currentSubstep.index}/{currentSubstep.total}
        </span>
      </div>

      <div className="space-y-1">
        {PACKAGE_STEP_PHASES.map((phase) => {
          const hasCurrent = phase.steps.includes(currentStep);
          const open = overrides[phase.key] ?? hasCurrent;
          const phaseSteps = phase.steps
            .map((number) => STEPS.find((step) => step.number === number))
            .filter((step): step is (typeof STEPS)[number] => Boolean(step));
          const done = phaseSteps.filter(
            (step) => flowPosition(step.number) < flowPosition(currentStep)
          ).length;

          return (
            <div key={phase.key}>
              <button
                type="button"
                onClick={() => togglePhase(phase.key, open)}
                aria-expanded={open}
                className={`flex w-full items-center gap-2 rounded-[10px] px-2 py-1.5 text-left transition-colors ${
                  hasCurrent ? "bg-brand-soft" : "hover:bg-surface-muted"
                }`}
              >
                <Icon
                  name={open ? "ChevronDown" : "ChevronRight"}
                  size={13}
                  className="flex-shrink-0 text-ink-subtle"
                />
                <span
                  className={`min-w-0 flex-1 truncate text-[12.5px] font-semibold ${
                    hasCurrent ? "text-brand-ink" : "text-ink-soft"
                  }`}
                >
                  {phase.label}
                </span>
                <span className="flex-shrink-0 text-[11px] font-medium text-ink-subtle">
                  {done}/{phaseSteps.length}
                </span>
              </button>

              {open && (
                <ul className="mt-0.5 space-y-0.5 pl-1">
                  {phaseSteps.map((step) => {
                    const locked = canAccessStep ? !canAccessStep(step.number) : false;
                    const isCompleted =
                      flowPosition(step.number) < flowPosition(currentStep);
                    const isCurrent = step.number === currentStep;

                    return (
                      <li key={step.number}>
                        <button
                          type="button"
                          title={
                            locked
                              ? "Locked — finish the earlier steps first"
                              : `${step.title} — ${phase.label} · substep ${
                                  phase.steps.indexOf(step.number) + 1
                                } of ${phaseSteps.length} · ${step.department}`
                          }
                          aria-disabled={locked}
                          onClick={() => {
                            // Locked steps still notify the parent so it can explain why.
                            onStepClick?.(step.number);
                          }}
                          className={`flex w-full items-center gap-2 rounded-[8px] px-2 py-1.5 text-left transition-colors ${
                            locked
                              ? "cursor-not-allowed opacity-45"
                              : isCurrent
                              ? "bg-brand text-white"
                              : "hover:bg-brand-soft"
                          }`}
                        >
                          <span
                            className={`flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full text-[10.5px] font-semibold ${
                              isCurrent
                                ? "bg-white/25 text-white"
                                : isCompleted
                                ? "bg-brand/15 text-brand"
                                : "bg-surface-muted text-ink-subtle"
                            }`}
                          >
                            {locked ? (
                              <Icon name="Shield" size={10} />
                            ) : isCompleted ? (
                              <Icon name="Check" size={11} />
                            ) : (
                              step.number
                            )}
                          </span>
                          <span
                            className={`min-w-0 flex-1 truncate text-[12.5px] ${
                              isCurrent
                                ? "font-semibold text-white"
                                : isCompleted
                                ? "font-medium text-ink"
                                : "text-ink-muted"
                            }`}
                          >
                            {step.title}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

