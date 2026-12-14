
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReviewRun, UseReview } from "@/features/review";
import { RequirementRow, evidenceOf, useEvidenceTexts } from "@/features/review/RequirementRow";

export interface ChecklistDrawerProps {
  run: ReviewRun;
  mayChange: UseReview["mayChange"];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onHighlightChanges: (changeIds: string[]) => void;
  /** Show it as a modal bottom sheet (phone focus mode) instead of a right-hand drawer. */
  sheet?: boolean;
}

/**
 * The Requirement checklist, as a right-hand drawer: must-haves first, then nice-to-haves. It is not modal and has no
 * overlay, so the highlighted Changes stay visible on the page behind it.
 */
export function ChecklistDrawer({ run, mayChange, open, onOpenChange, onHighlightChanges, sheet = false }: ChecklistDrawerProps) {
  const texts = useEvidenceTexts(run);
  const citing = (requirementId: string) => run.changes.filter((c) => c.requirementIds.some((id) => id === requirementId)).map((c) => c.id as string);
  const groups = [
    { label: "Must-have", items: run.requirements.filter((r) => r.importance === "must_have") },
    { label: "Nice-to-have", items: run.requirements.filter((r) => r.importance !== "must_have") },
  ];

  return (
    <Dialog.Root
      modal={sheet}
      open={open}
      onOpenChange={(next) => {
        if (!next) onHighlightChanges([]);
        onOpenChange(next);
      }}
    >
      <Dialog.Portal>
        {sheet && <Dialog.Overlay className="fixed inset-0 z-40 bg-fg/40" />}
        <Dialog.Content
          onInteractOutside={sheet ? undefined : (e) => e.preventDefault()}
          className={
            sheet
              ? "fixed inset-x-0 bottom-0 z-50 flex max-h-[85vh] flex-col gap-4 overflow-y-auto rounded-t-hero bg-bg p-5 pb-8 shadow-xl"
              : "fixed inset-y-0 right-0 z-40 flex w-96 max-w-[calc(100vw-2rem)] flex-col gap-4 overflow-y-auto bg-bg p-5 shadow-xl ring-1 ring-line"
          }
        >
          <div className="flex items-start justify-between gap-2">
            <Dialog.Title className="text-xl font-bold tracking-tight">Requirement checklist</Dialog.Title>
            <Dialog.Close aria-label="Close checklist" className="inline-flex size-10 items-center justify-center rounded-btn text-fg-2 hover:bg-soft">
              <X aria-hidden="true" size={18} strokeWidth={2} />
            </Dialog.Close>
          </div>
          <Dialog.Description className="text-[13px] text-fg-2">As proposed. The final score is recalculated from your decisions when you submit.</Dialog.Description>
          {groups.map(
            ({ label, items }) =>
              items.length > 0 && (
                <section key={label} aria-label={label} className="flex flex-col gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-fg-3">{label}</h3>
                  <ul className="flex flex-col gap-2">
                    {items.map((r) => (
                      <RequirementRow
                        key={r.id}
                        requirement={r}
                        mayChange={mayChange.has(r.id)}
                        evidence={evidenceOf(r, texts)}
                        citing={citing(r.id)}
                        onHighlight={onHighlightChanges}
                      />
                    ))}
                  </ul>
                </section>
              ),
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
