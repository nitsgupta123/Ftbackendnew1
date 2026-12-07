"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { Icon } from "../ui/icons";
import BlogRichTextEditor from "@/components/blogs/RichTextEditorLazy";
import type { BookingPolicyData } from "@/lib/package-types";
import { saveButtonLabel, stepPreviousButtonClass, stepSaveButtonClass, type StepFormBaseProps } from "./step-form-props";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import CollapsibleSection from "./CollapsibleSection";
interface BookingPolicyFormProps extends StepFormBaseProps {
  onNext: (data: BookingPolicyData) => void;
  onPrevious: () => void;
  initialData?: BookingPolicyData | null;
}
interface CancellationRow {
  id: string;
  from: string;
  to: string;
  clientCharge: string;
}
export default function BookingPolicyForm({
  onNext,
  onPrevious,
  isSaving = false,
  initialData
}: BookingPolicyFormProps) {
  const [paymentMode, setPaymentMode] = useState("full");
  const [depositAmount, setDepositAmount] = useState("");
  const [balanceDue, setBalanceDue] = useState("");
  const [confirmationRule, setConfirmationRule] = useState("Booking is only confirmed after payment is received, verified by accounts, and supplier availability is reconfirmed.");
  const [amendmentPolicy, setAmendmentPolicy] = useState("");
  const [exceptionApproval, setExceptionApproval] = useState("Who can approve exceptions, refunds, changes, goodwill offers.");
  const [refundableComponents, setRefundableComponents] = useState("");
  const [nonRefundableComponents, setNonRefundableComponents] = useState("");
  const [cancellationRows, setCancellationRows] = useState<CancellationRow[]>([{
    id: "1",
    from: "90 days before",
    to: "61 days before",
    clientCharge: "Admin fee only"
  }, {
    id: "2",
    from: "30 days before",
    to: "Travel date",
    clientCharge: "Non-refundable"
  }]);
  // Every policy section is independently collapsible (checklist section 8).
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    payment: true,
    confirmation: true,
    cancellation: true,
    amendment: true,
    exception: true,
    refundable: true,
    nonRefundable: true,
  });
  const toggleSection = (key: string, open: boolean) =>
    setOpenSections((prev) => ({ ...prev, [key]: open }));
  const setAllSections = (open: boolean) =>
    setOpenSections({
      payment: open,
      confirmation: open,
      cancellation: open,
      amendment: open,
      exception: open,
      refundable: open,
      nonRefundable: open,
    });
  // Hydrate from saved data so Save & Continue never wipes an existing policy.
  useEffect(() => {
    if (!initialData) return;
    setPaymentMode(initialData.paymentMode || "full");
    setDepositAmount(initialData.depositAmount ?? "");
    setBalanceDue(initialData.balanceDue ?? "");
    setConfirmationRule(initialData.confirmationRule ?? "");
    setAmendmentPolicy(initialData.amendmentPolicy ?? "");
    setExceptionApproval(initialData.exceptionApproval ?? "");
    setRefundableComponents(initialData.refundableComponents ?? "");
    setNonRefundableComponents(initialData.nonRefundableComponents ?? "");
    if (initialData.cancellationRows?.length) {
      setCancellationRows(
        initialData.cancellationRows.map((row, index) => ({
          id: row.id || String(index + 1),
          from: row.from ?? "",
          to: row.to ?? "",
          clientCharge: row.clientCharge ?? "",
        }))
      );
    }
  }, [initialData]);

  const addCancellationRow = () => {
    setCancellationRows(prev => [...prev, {
      id: String(Date.now()),
      from: "",
      to: "",
      clientCharge: ""
    }]);
  };
  const updateCancellationRow = (id: string, field: keyof CancellationRow, value: string) => {
    setCancellationRows(prev => prev.map(row => row.id === id ? {
      ...row,
      [field]: value
    } : row));
  };
  const removeCancellationRow = (id: string) => {
    setCancellationRows(prev => (prev.length <= 1 ? prev : prev.filter(row => row.id !== id)));
  };
  const inputClass = "w-full h-[48px] px-4 text-sm border border-line rounded-lg bg-surface text-ink placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition-colors";
  const selectClass = `${inputClass} cursor-pointer appearance-none bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2712%27 height=%2712%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%239CA3AF%27 stroke-width=%272%27%3E%3Cpath d=%27m6 9 6 6 6-6%27/%3E%3C/svg%3E')] bg-[length:12px] bg-[right_16px_center] bg-no-repeat pr-10`;
  const labelClass = "block text-sm font-semibold text-ink mb-2";
  const sectionToggleClass = "h-9 px-3 text-xs font-semibold rounded-lg border border-line bg-surface text-ink hover:bg-surface-muted transition-colors";
  const rowInputClass = "w-full h-[44px] px-4 text-sm border border-line rounded-full bg-surface text-ink placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition-colors";
  return <div className="space-y-4 animate-fade-in">
      {/* Header card with expand / collapse all controls */}
      <div className="bg-surface rounded-lg border border-line px-6 pt-6 pb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-ink">Booking Policy</h2>
          <p className="text-sm text-ink-subtle mt-1.5 max-w-3xl leading-relaxed">
            Use a structured payment and cancellation setup instead of one messy
            text box. Online sales should default to full payment where possible.
            Each section below opens and closes on its own.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setAllSections(true)} className={sectionToggleClass}>
            Expand all
          </button>
          <button type="button" onClick={() => setAllSections(false)} className={sectionToggleClass}>
            Collapse all
          </button>
        </div>
      </div>

      <CollapsibleSection
        id="booking-payment-terms"
        title="Payment terms"
        summary="Payment mode, deposit amount and balance due"
        open={openSections.payment}
        onToggle={open => toggleSection("payment", open)}
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-5">
          <div>
            <Label className={labelClass}>Payment mode</Label>
            <NativeSelect value={paymentMode} onChange={e => setPaymentMode(e.target.value)} className={selectClass}>
              
              <option value="full">Full payment online</option>
              <option value="deposit">Deposit + balance</option>
              <option value="installments">Installments</option>
            </NativeSelect>
          </div>

          <div>
            <Label className={labelClass}>Deposit amount or percentage</Label>
            <Input type="text" placeholder="Example: 30%" value={depositAmount} onChange={e => setDepositAmount(e.target.value)} className={inputClass} />
            
          </div>

          <div>
            <Label className={labelClass}>Balance due</Label>
            <Input type="text" placeholder="Example: 30 days" value={balanceDue} onChange={e => setBalanceDue(e.target.value)} className={inputClass} />
            
          </div>
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        id="booking-confirmation-rule"
        title="Confirmation rule"
        summary="When a booking counts as confirmed"
        open={openSections.confirmation}
        onToggle={open => toggleSection("confirmation", open)}
      >
          <BlogRichTextEditor
            value={confirmationRule}
            onChange={setConfirmationRule}
            placeholder="Booking is only confirmed after payment is received, verified by accounts, and supplier availability is reconfirmed."
            defaultHeight={140}
            minHeight={120}
            maxHeight={420}
            compact
          />
      </CollapsibleSection>

      <CollapsibleSection
        id="booking-cancellation"
        title="Cancellation policy builder"
        summary={`${cancellationRows.length} rule${cancellationRows.length === 1 ? "" : "s"} — shown internally or converted into client-facing wording`}
        open={openSections.cancellation}
        onToggle={open => toggleSection("cancellation", open)}
      >
        <div className="space-y-5">
          <div className="overflow-x-auto pb-1">
            <div className="min-w-[560px]">
              <div className="grid grid-cols-[1fr_1fr_1fr_44px] gap-3 text-sm font-semibold text-ink pb-3">
                <span>From</span>
                <span>To</span>
                <span>Client charge</span>
                <span aria-hidden />
              </div>

              <div className="space-y-3">
                {cancellationRows.map(row => <div key={row.id} className="grid grid-cols-[1fr_1fr_1fr_44px] gap-3 items-center">
                  
                    <Input type="text" placeholder="e.g., 90 days before" value={row.from} onChange={e => updateCancellationRow(row.id, "from", e.target.value)} className={rowInputClass} />
                  
                    <Input type="text" placeholder="e.g., 61 days before" value={row.to} onChange={e => updateCancellationRow(row.id, "to", e.target.value)} className={rowInputClass} />
                  
                    <Input type="text" placeholder="e.g., Admin fee only" value={row.clientCharge} onChange={e => updateCancellationRow(row.id, "clientCharge", e.target.value)} className={rowInputClass} />

                    <button
                      type="button"
                      onClick={() => removeCancellationRow(row.id)}
                      disabled={cancellationRows.length <= 1}
                      title={cancellationRows.length <= 1 ? "At least one cancellation rule is required" : "Remove cancellation rule"}
                      aria-label="Remove cancellation rule"
                      className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-full border border-line bg-surface text-ink-subtle hover:border-danger hover:bg-danger-soft hover:text-danger transition-colors disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line disabled:hover:bg-surface disabled:hover:text-ink-subtle"
                    >
                      <Icon name="Trash2" size={16} />
                    </button>
                  
                  </div>)}
              </div>
            </div>
          </div>

          <Button type="button" onClick={addCancellationRow} className="h-10 px-5 text-sm font-medium text-white bg-navy rounded-[10px] hover:bg-navy/90 transition-colors flex items-center gap-2 shadow-sm">
            
            <Plus size={14} />
            Add cancellation rule
          </Button>
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        id="booking-amendment-policy"
        title="Amendment policy"
        summary="What is allowed, plus any fees, for changes after confirmation"
        open={openSections.amendment}
        onToggle={open => toggleSection("amendment", open)}
      >
          <BlogRichTextEditor
            value={amendmentPolicy}
            onChange={setAmendmentPolicy}
            placeholder="Describe the amendment policy..."
            defaultHeight={140}
            minHeight={120}
            maxHeight={420}
            compact
          />
      </CollapsibleSection>

      <CollapsibleSection
        id="booking-exception-approval"
        title="Exception approval rules"
        summary="Who can approve exceptions, refunds, changes and goodwill offers"
        open={openSections.exception}
        onToggle={open => toggleSection("exception", open)}
      >
          <BlogRichTextEditor
            value={exceptionApproval}
            onChange={setExceptionApproval}
            placeholder="Who can approve exceptions, refunds, changes, goodwill offers."
            defaultHeight={140}
            minHeight={120}
            maxHeight={420}
            compact
          />
      </CollapsibleSection>

      <CollapsibleSection
        id="booking-refundable-components"
        title="Refundable components"
        summary="Which parts of the package can be refunded"
        open={openSections.refundable}
        onToggle={open => toggleSection("refundable", open)}
      >
          <BlogRichTextEditor
            value={refundableComponents}
            onChange={setRefundableComponents}
            placeholder="List refundable components..."
            defaultHeight={140}
            minHeight={120}
            maxHeight={420}
            compact
          />
      </CollapsibleSection>

      <CollapsibleSection
        id="booking-non-refundable-components"
        title="Non-refundable components"
        summary="Which parts of the package are never refundable"
        open={openSections.nonRefundable}
        onToggle={open => toggleSection("nonRefundable", open)}
      >
          <BlogRichTextEditor
            value={nonRefundableComponents}
            onChange={setNonRefundableComponents}
            placeholder="List non-refundable components..."
            defaultHeight={140}
            minHeight={120}
            maxHeight={420}
            compact
          />
      </CollapsibleSection>

      {/* Footer navigation */}
      <div className="bg-surface rounded-lg border border-line px-6 py-4 flex items-center justify-between flex-wrap gap-3">
        <Button type="button" onClick={onPrevious} className={stepPreviousButtonClass}>
          
          <Icon name="ChevronLeft" size={16} />
          Previous
        </Button>

        <p className="text-xs text-ink-subtle flex-1 text-center">
          Incomplete sections stay as draft.
        </p>

        <Button type="button" onClick={() => onNext({
        paymentMode,
        depositAmount,
        balanceDue,
        confirmationRule,
        cancellationRows,
        amendmentPolicy,
        exceptionApproval,
        refundableComponents,
        nonRefundableComponents
      })} disabled={isSaving} data-package-step-save="" className={stepSaveButtonClass}>
          
          {saveButtonLabel(isSaving)}
          <Icon name="ChevronRight" size={16} />
        </Button>
      </div>
    </div>;
}
