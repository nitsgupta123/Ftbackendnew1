"use client";

import { STEPS } from "@/lib/constants";
import { flowPosition, phaseForStep, substepForStep } from "./package-step-phases";

interface ProgressCardProps {
  currentStep?: number;
}

export default function ProgressCard({ currentStep = 1 }: ProgressCardProps) {
  const totalSteps = STEPS.length;
  // Flow order follows the phases (3 → 5 → 6 → 7 → 4 …), so the bar never
  // jumps backwards when the wizard leaves a phase.
  const position = flowPosition(currentStep);
  const percent = Math.round((position / totalSteps) * 100);
  const substep = substepForStep(currentStep);

  return (
    <div className="bg-brand-soft rounded-[12px] border border-brand px-3 py-2">
      <div className="flex items-center gap-2">
        <span className="whitespace-nowrap text-[11px] font-semibold text-ink">Progress</span>
        <div className="h-1 flex-1 rounded-full bg-brand/20">
          <div
            className="h-1 rounded-full bg-brand transition-all duration-500"
            style={{ width: `${percent}%` }}
          />
        </div>
        <span className="text-[11px] font-semibold text-ink">{percent}%</span>
      </div>
      <p className="mt-1 text-[10.5px] font-medium text-ink-muted">
        {phaseForStep(currentStep).label} · Substep {substep.index} of {substep.total} · Step{" "}
        {position} of {totalSteps}
      </p>
    </div>
  );
}