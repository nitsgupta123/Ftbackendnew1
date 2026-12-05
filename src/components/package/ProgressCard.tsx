"use client";

import { STEPS } from "@/lib/constants";

interface ProgressCardProps {
  currentStep?: number;
}

export default function ProgressCard({ currentStep = 1 }: ProgressCardProps) {
  const totalSteps = STEPS.length;
  const percent = Math.round((currentStep / totalSteps) * 100);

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
    </div>
  );
}