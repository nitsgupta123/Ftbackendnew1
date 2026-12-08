"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Icon } from "../ui/icons";
import type { FaqItem as FaqItemData } from "@/lib/package-types";
import { saveButtonLabel, stepPreviousButtonClass, stepSaveButtonClass, type StepFormBaseProps } from "./step-form-props";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
interface FrontEndFaqsFormProps extends StepFormBaseProps {
  onNext: (data: FaqItemData[]) => void;
  onPrevious: () => void;
  initialData?: FaqItemData[] | null;
}
interface FaqItem {
  id: string;
  question: string;
  visibility: string;
  answer: string;
}
const VISIBILITY_OPTIONS = ["Show on front-end", "Hide from front-end"];

const createEmptyFaq = (): FaqItem => ({
  id: String(Date.now()),
  question: "",
  visibility: VISIBILITY_OPTIONS[0],
  answer: "",
});

/** Saved FAQs come from the API — hydrate the editor from them so Previous shows the saved data. */
function toFaqRows(items?: FaqItemData[] | null): FaqItem[] {
  const rows = (items ?? []).map((item, index) => ({
    id: item.id ? String(item.id) : String(index + 1),
    question: item.question ?? "",
    visibility: item.visibility?.trim() || VISIBILITY_OPTIONS[0],
    answer: item.answer ?? "",
  }));
  return rows.length > 0 ? rows : [createEmptyFaq()];
}

export default function FrontEndFaqsForm({
  initialData,
  onNext,
  onPrevious,
  isSaving = false
}: FrontEndFaqsFormProps) {
  const [faqs, setFaqs] = useState<FaqItem[]>(() => toFaqRows(initialData));
  // Re-sync when the package reloads (e.g. after Save & Continue then Previous)
  // without calling setState inside an effect.
  const faqSyncKey = JSON.stringify(initialData ?? null);
  const [appliedFaqKey, setAppliedFaqKey] = useState(faqSyncKey);
  if (appliedFaqKey !== faqSyncKey) {
    setAppliedFaqKey(faqSyncKey);
    setFaqs(toFaqRows(initialData));
  }
  const inputClass = "w-full h-[48px] px-4 text-sm border border-line rounded-lg bg-surface text-ink placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition-colors";
  const selectClass = `${inputClass} cursor-pointer appearance-none bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2712%27 height=%2712%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%239CA3AF%27 stroke-width=%272%27%3E%3Cpath d=%27m6 9 6 6 6-6%27/%3E%3C/svg%3E')] bg-[length:12px] bg-[right_16px_center] bg-no-repeat pr-10`;
  const labelClass = "block text-sm font-semibold text-ink mb-2";
  const textareaClass = "w-full min-h-[120px] px-4 py-3 text-sm border border-line rounded-lg bg-surface text-ink placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition-colors resize-y";
  const updateFaq = (id: string, field: keyof FaqItem, value: string) => {
    setFaqs(prev => prev.map(faq => faq.id === id ? {
      ...faq,
      [field]: value
    } : faq));
  };
  const addFaq = () => {
    setFaqs(prev => [...prev, {
      id: String(Date.now()),
      question: "",
      visibility: "Show on front-end",
      answer: ""
    }]);
  };
  const deleteFaq = (id: string) => {
    setFaqs((prev) => {
      if (prev.length <= 1) {
        return [
          {
            id: String(Date.now()),
            question: "",
            visibility: "Show on front-end",
            answer: "",
          },
        ];
      }
      return prev.filter((faq) => faq.id !== id);
    });
  };
  return <div className="space-y-6 animate-fade-in">
      <div className="bg-surface rounded-lg border border-line p-6 space-y-6">
        <div>
          <h2 className="text-lg font-bold text-ink">Front-End FAQs</h2>
          <p className="text-sm text-ink-subtle mt-1.5 max-w-3xl leading-relaxed">
            FAQs shown on the package page. These should answer actual client
            buying concerns and support SEO without adding generic filler.
          </p>
        </div>

        <div className="space-y-4">
          {faqs.map((faq, index) => <div key={faq.id} className="rounded-lg border border-line p-5 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-sm font-bold text-ink">
                  FAQ {index + 1}
                </h3>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => deleteFaq(faq.id)}
                  className="h-[36px] w-[36px] shrink-0 border-line-strong text-ink-muted hover:text-danger hover:border-danger/30"
                  aria-label={`Delete FAQ ${index + 1}`}
                  title="Delete FAQ"
                >
                  <Icon name="Trash2" size={16} />
                </Button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-[1fr_220px] gap-x-6 gap-y-5">
                <div>
                  <Label htmlFor={`faq-question-${faq.id}`} className={labelClass}>
                    Question
                  </Label>
                  <Input id={`faq-question-${faq.id}`} type="text" value={faq.question} onChange={e => updateFaq(faq.id, "question", e.target.value)} className={inputClass} />
                
                </div>

                <div>
                  <Label htmlFor={`faq-visibility-${faq.id}`} className={labelClass}>
                  
                    Visibility
                  </Label>
                  <NativeSelect id={`faq-visibility-${faq.id}`} value={faq.visibility} onChange={e => updateFaq(faq.id, "visibility", e.target.value)} className={selectClass}>
                  
                    {VISIBILITY_OPTIONS.map(option => <option key={option} value={option}>
                        {option}
                      </option>)}
                  </NativeSelect>
                </div>
              </div>

              <div>
                <Label htmlFor={`faq-answer-${faq.id}`} className={labelClass}>
                  Answer
                </Label>
                <Textarea id={`faq-answer-${faq.id}`} value={faq.answer} onChange={e => updateFaq(faq.id, "answer", e.target.value)} className={textareaClass} />
              
              </div>
            </div>)}
        </div>

        <Button type="button" onClick={addFaq} className="h-11 px-5 text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand/90 transition-colors flex items-center gap-2 shadow-sm">
          
          <Plus size={16} />
          Add FAQ
        </Button>
      </div>

      <div className="bg-surface rounded-lg border border-line px-6 py-4 flex items-center justify-between flex-wrap gap-3">
        <Button type="button" onClick={onPrevious} className={stepPreviousButtonClass}>
          
          <Icon name="ChevronLeft" size={16} />
          Previous
        </Button>

        <p className="text-xs text-ink-subtle flex-1 text-center">
          Incomplete sections stay as draft.
        </p>

        <Button type="button" onClick={() => onNext(faqs)} disabled={isSaving} data-package-step-save="" className={stepSaveButtonClass}>
          
          {saveButtonLabel(isSaving)}
          <Icon name="ChevronRight" size={16} />
        </Button>
      </div>
    </div>;
}
