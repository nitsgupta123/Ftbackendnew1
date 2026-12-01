"use client";

import { STEPS } from "@/lib/constants";

interface ProgressCardProps {
  currentStep?: number;
}

export default function ProgressCard({ currentStep = 1 }: ProgressCardProps) {
  const totalSteps = STEPS.length;
  const percent = Math.round((currentStep / totalSteps) * 100);

  return (
    <div className="bg-brand-soft rounded-[16px] border border-brand p-5">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-semibold text-ink">
          Package progress
        </h3>
        <span className="text-[18px] font-semibold tracking-[-0.02em] text-ink">{percent}%</span>
      </div>

      {/* Progress bar */}
      <div className="w-full bg-brand/20 rounded-full h-2.5">
        <div
          className="bg-brand h-2.5 rounded-full transition-all duration-500"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}