import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { itemTexts, type RequirementCoverageSummary, type RunView } from "@resume-ai/shared";
import { Chip } from "@/ui/Chip";
import { cx } from "@/ui/cx";

const VERDICT = {
  met: { word: "met", tone: "text-ok" },
  partially_met: { word: "partially met", tone: "text-warn-fg" },
  unmet: { word: "unmet", tone: "text-danger" },
} as const;

/** The verdict as a word, in the Review checklist's color. */
export function Verdict({ verdict }: { verdict: keyof typeof VERDICT }) {
  return <span className={cx("font-semibold", VERDICT[verdict].tone)}>{VERDICT[verdict].word}</span>;
}

type WithCvs = Pick<Extract<RunView, { status: "awaiting_review" | "completed" }>, "cv" | "originalCv" | "userEvidence">;

/** Evidence ID to text: Items of the original CV, then the Tailored CV, then the user's own Answers. */
export function useEvidenceTexts(run: WithCvs): Map<string, string> {
  return useMemo(() => {
    const map = new Map([...itemTexts(run.originalCv), ...itemTexts(run.cv)]);
    for (const e of run.userEvidence) map.set(e.id, e.text);
    return map;
  }, [run.originalCv, run.cv, run.userEvidence]);
}

/** The cited Evidence of a Requirement that has text. An ID with no text is skipped. */
export function evidenceOf(r: RequirementCoverageSummary, texts: Map<string, string>): { id: string; text: string }[] {
  return r.after.evidenceIds.flatMap((id) => (texts.has(id) ? [{ id, text: texts.get(id)! }] : []));
}

export interface RequirementRowProps {
  requirement: RequirementCoverageSummary;
  evidence: { id: string; text: string }[];
  mayChange?: boolean;
  /** The IDs of the Changes that cite this Requirement, passed to `onHighlight` on hover and focus. */
  citing?: string[];
  onHighlight?: (changeIds: string[]) => void;
  /** Leave out "Why this verdict" when there is no reason and no Evidence text. */
  hideEmptyWhy?: boolean;
}

/** One Requirement: text, verdict before and after, chips, and a "Why this verdict" disclosure. */
export function RequirementRow({ requirement: r, evidence, mayChange = false, citing = [], onHighlight, hideEmptyWhy = false }: RequirementRowProps) {
  const [open, setOpen] = useState(false);
  const panelId = `req-${r.id}-detail`;
  const hasWhy = !hideEmptyWhy || r.after.reason.trim() !== "" || evidence.length > 0;
  return (
    <li
      className="rounded-tile bg-surface p-3 ring-1 ring-line"
      onMouseEnter={() => onHighlight?.(citing)}
      onMouseLeave={() => onHighlight?.([])}
      onFocus={() => onHighlight?.(citing)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onHighlight?.([]);
      }}
    >
      <p className="text-[15px] font-semibold [overflow-wrap:anywhere]">{r.text}</p>
      <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px]">
        <span className="sr-only">Verdict before:</span>
        <Verdict verdict={r.before} />
        <span aria-hidden="true">→</span>
        <span className="sr-only">after:</span>
        <Verdict verdict={r.after.verdict} />
        {r.confirmedGap && <Chip variant="badge">Confirmed Gap</Chip>}
        {mayChange && <Chip variant="warn">May change</Chip>}
      </p>
      {hasWhy && (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((v) => !v)}
          className="mt-2 inline-flex min-h-8 items-center gap-1 text-[13px] font-semibold text-accent"
        >
          <ChevronDown aria-hidden="true" size={14} strokeWidth={2} className={cx("transition-transform duration-150 motion-reduce:transition-none", open && "rotate-180")} />
          Why this verdict
        </button>
      )}
      {hasWhy && open && (
        <div id={panelId} className="mt-1 flex flex-col gap-2 text-left text-[13px] text-fg-2 [overflow-wrap:anywhere]">
          <p>{r.after.reason}</p>
          {evidence.length > 0 && (
            <div>
              <p className="font-semibold text-fg">Evidence</p>
              <ul className="mt-1 flex flex-col gap-1">
                {evidence.map((e) => (
                  <li key={e.id} className="rounded-sm bg-soft px-2 py-1">
                    &ldquo;{e.text}&rdquo;
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </li>
  );
}
