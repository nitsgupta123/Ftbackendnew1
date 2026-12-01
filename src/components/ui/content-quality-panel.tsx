"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { checkContentQuality } from "@/lib/content-quality-api";
import type {
  ContentDialect,
  ContentIssue,
  ContentIssueCategory,
  ContentQualityGrade,
  ContentQualityMode,
  ContentQualityResult,
} from "@/lib/content-quality-types";
import { cn } from "@/lib/utils";

type CheckStatus = "idle" | "checking" | "done" | "error";
type CategoryFilter = "all" | ContentIssueCategory;

const MAX_VISIBLE_ISSUES = 80;

const CATEGORY_STYLES: Record<ContentIssueCategory, string> = {
  spelling: "bg-danger-soft text-danger",
  grammar: "bg-warning-soft text-warning",
  style: "bg-surface-muted text-ink-soft",
};

const CATEGORY_LABELS: Record<CategoryFilter, string> = {
  all: "All",
  spelling: "Spelling",
  grammar: "Grammar",
  style: "Style",
};

const GRADE_STYLES: Record<ContentQualityGrade, string> = {
  excellent: "text-success",
  good: "text-success",
  fair: "text-warning",
  "needs-work": "text-danger",
};

const GRADE_LABELS: Record<ContentQualityGrade, string> = {
  excellent: "Excellent",
  good: "Good",
  fair: "Needs polish",
  "needs-work": "Needs work",
};

const DIALECT_LABELS: Record<ContentDialect, string> = {
  american: "English (US)",
  british: "English (UK)",
  australian: "English (AU)",
  canadian: "English (CA)",
  indian: "English (IN)",
};

/** Escapes text so a suggestion can be written straight into editor HTML. */
function escapeHtmlText(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Rewrites the HTML for a single issue using the mapped offset. */
function applyIssueFix(html: string, issue: ContentIssue, suggestion: string): string {
  if (issue.htmlOffset == null || issue.htmlLength == null) return html;
  return (
    html.slice(0, issue.htmlOffset) +
    escapeHtmlText(suggestion) +
    html.slice(issue.htmlOffset + issue.htmlLength)
  );
}

interface FixableIssue {
  issue: ContentIssue;
  suggestion: string;
}

/** Issues that can be rewritten in place, latest first so offsets stay valid. */
function collectFixableIssues(issues: ContentIssue[]): FixableIssue[] {
  const fixable: FixableIssue[] = [];
  for (const issue of issues) {
    if (issue.htmlOffset == null || issue.htmlLength == null) continue;
    const suggestion = issue.suggestions[0];
    if (!suggestion || issue.suggestionKinds[0] === "insert") continue;
    fixable.push({ issue, suggestion });
  }
  return fixable.sort((a, b) => (b.issue.htmlOffset ?? 0) - (a.issue.htmlOffset ?? 0));
}

interface ContentQualityPanelProps {
  /** Current editor HTML for the page or blog content field. */
  html: string;
  /** Called with rewritten HTML when the editor can accept an automatic fix. */
  onApplyFix?: (nextHtml: string) => void;
  className?: string;
}

function summaryText(result: ContentQualityResult): string {
  const { counts } = result;
  if (counts.total === 0) {
    return `No spelling or grammar issues found in ${result.words} ${
      result.words === 1 ? "word" : "words"
    }.`;
  }
  const parts: string[] = [];
  if (counts.spelling) parts.push(`${counts.spelling} spelling`);
  if (counts.grammar) parts.push(`${counts.grammar} grammar`);
  if (counts.style) parts.push(`${counts.style} style`);
  return `${counts.total} ${counts.total === 1 ? "issue" : "issues"} found (${parts.join(
    ", "
  )}).`;
}


function IssueRow({
  issue,
  onApply,
}: {
  issue: ContentIssue;
  onApply: ((suggestion: string) => void) | null;
}) {
  const canApply = onApply !== null && issue.htmlOffset !== null;

  return (
    <li className="flex flex-col gap-1 border-t border-line/60 px-3 py-2 first:border-t-0">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
            CATEGORY_STYLES[issue.category]
          )}
        >
          {issue.kind}
        </span>
        <span
          className="text-xs text-ink"
          title={issue.description ?? `${issue.kind} · ${issue.rule}`}
        >
          {issue.message}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 text-xs text-ink-subtle">
        <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink">
          {issue.problem}
        </span>
        {issue.suggestions.length > 0 ? (
          <span className="flex flex-wrap items-center gap-1">
            <Icon name="ChevronRight" size={11} />
            {issue.suggestions.map((suggestion, index) => {
              const kind = issue.suggestionKinds[index] ?? "replace";
              const label = kind === "remove" ? "Remove" : suggestion;
              if (canApply && kind !== "insert") {
                return (
                  <button
                    key={`${suggestion}-${index}`}
                    type="button"
                    onClick={() => onApply?.(suggestion)}
                    title={
                      kind === "remove"
                        ? "Delete this text from the editor"
                        : `Replace with "${suggestion}"`
                    }
                    className="rounded bg-success-soft px-1.5 py-0.5 text-[11px] font-medium text-success transition-colors hover:bg-success/20"
                  >
                    {label}
                  </button>
                );
              }
              return (
                <span
                  key={`${suggestion}-${index}`}
                  className="rounded bg-success-soft px-1.5 py-0.5 text-[11px] font-medium text-success"
                >
                  {label}
                </span>
              );
            })}
          </span>
        ) : (
          <span className="text-[11px] italic">no suggestion</span>
        )}
      </div>
    </li>
  );
}

function StatChip({ label, value }: { label: string; value: string }) {
  return (
    <span className="flex items-center gap-1 text-[11px] text-ink-subtle">
      <span className="font-medium text-ink-soft">{value}</span>
      {label}
    </span>
  );
}

function ScoreCard({ result }: { result: ContentQualityResult }) {
  const { stats, counts } = result;
  return (
    <div className="flex items-center gap-3 rounded-md border border-line bg-surface px-3 py-2">
      <div className="flex w-12 shrink-0 flex-col items-center">
        <span className={cn("text-2xl font-semibold leading-none", GRADE_STYLES[stats.grade])}>
          {stats.score}
        </span>
        <span className="text-[10px] uppercase tracking-wide text-ink-subtle">score</span>
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-ink">
          <Icon
            name={stats.grade === "excellent" || stats.grade === "good" ? "CheckCircle" : "Info"}
            size={12}
            className={GRADE_STYLES[stats.grade]}
          />
          {GRADE_LABELS[stats.grade]}
          <span className="font-normal text-ink-subtle">
            · {counts.total} {counts.total === 1 ? "issue" : "issues"} ·{" "}
            {stats.issuesPerHundredWords}/100 words
          </span>
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-0.5">
          <StatChip label="words" value={String(stats.words)} />
          <StatChip label="sentences" value={String(stats.sentences)} />
          <StatChip label="words/sentence" value={String(stats.averageWordsPerSentence)} />
          <StatChip label="min read" value={String(stats.readingTimeMinutes)} />
          <StatChip label="reading ease" value={String(stats.readingEase)} />
          <StatChip label="grade level" value={String(stats.gradeLevel)} />
          {stats.passiveVoiceCount > 0 && (
            <StatChip label="possible passive" value={String(stats.passiveVoiceCount)} />
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * On-demand spelling, grammar and readability review for page/blog content.
 * Runs against the offline Harper checker on the API server, so content never
 * leaves the deployment, and can rewrite the editor HTML when a fix is safe.
 */
export default function ContentQualityPanel({
  html,
  onApplyFix,
  className,
}: ContentQualityPanelProps) {
  const [status, setStatus] = useState<CheckStatus>("idle");
  const [result, setResult] = useState<ContentQualityResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checkedHtml, setCheckedHtml] = useState("");
  const [mode, setMode] = useState<ContentQualityMode>("standard");
  const [dialect, setDialect] = useState<ContentDialect>("american");
  const [filter, setFilter] = useState<CategoryFilter>("all");
  const [appliedNote, setAppliedNote] = useState<string | null>(null);

  const hasContent = html.trim().length > 0;
  const isStale = status === "done" && checkedHtml !== html;
  const canApplyFixes = typeof onApplyFix === "function";

  const filteredIssues = result
    ? filter === "all"
      ? result.issues
      : result.issues.filter((issue) => issue.category === filter)
    : [];
  const visibleIssues = filteredIssues.slice(0, MAX_VISIBLE_ISSUES);
  const fixable = result ? collectFixableIssues(filteredIssues) : [];

  async function runCheck(overrides?: { mode?: ContentQualityMode; dialect?: ContentDialect }) {
    const nextMode = overrides?.mode ?? mode;
    const nextDialect = overrides?.dialect ?? dialect;

    setStatus("checking");
    setError(null);
    setAppliedNote(null);
    try {
      const next = await checkContentQuality({ html, mode: nextMode, dialect: nextDialect });
      setResult(next);
      setCheckedHtml(html);
      setFilter("all");
      setStatus("done");
    } catch (err) {
      setResult(null);
      setError(
        err instanceof Error ? err.message : "Could not check this content right now."
      );
      setStatus("error");
    }
  }

  function handleModeChange(nextMode: ContentQualityMode) {
    setMode(nextMode);
    if (status === "done" || status === "error") {
      void runCheck({ mode: nextMode });
    }
  }

  function handleDialectChange(nextDialect: ContentDialect) {
    setDialect(nextDialect);
    if (status === "done" || status === "error") {
      void runCheck({ dialect: nextDialect });
    }
  }

  function applySingleFix(issue: ContentIssue, suggestion: string) {
    if (!onApplyFix) return;
    onApplyFix(applyIssueFix(html, issue, suggestion));
    setAppliedNote("Fix applied. Re-check to refresh the results.");
  }

  function applyAllFixes() {
    if (!onApplyFix || fixable.length === 0) return;
    let nextHtml = html;
    for (const { issue, suggestion } of fixable) {
      nextHtml = applyIssueFix(nextHtml, issue, suggestion);
    }
    onApplyFix(nextHtml);
    setAppliedNote(
      `Applied ${fixable.length} ${fixable.length === 1 ? "fix" : "fixes"}. Re-check to refresh the results.`
    );
  }

  return (
    <div
      className={cn(
        "rounded-lg border border-line bg-surface-muted/40 p-3",
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-soft">
          <Icon name="CheckCheck" size={13} />
          Spelling &amp; grammar
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <NativeSelect
            size="sm"
            wrapperClassName="w-auto"
            aria-label="Check depth"
            value={mode}
            onChange={(event) => handleModeChange(event.target.value as ContentQualityMode)}
            disabled={status === "checking"}
          >
            <NativeSelectOption value="standard">Standard</NativeSelectOption>
            <NativeSelectOption value="thorough">Thorough</NativeSelectOption>
          </NativeSelect>
          <NativeSelect
            size="sm"
            wrapperClassName="w-auto"
            aria-label="English dialect"
            value={dialect}
            onChange={(event) => handleDialectChange(event.target.value as ContentDialect)}
            disabled={status === "checking"}
          >
            {(Object.keys(DIALECT_LABELS) as ContentDialect[]).map((value) => (
              <NativeSelectOption key={value} value={value}>
                {DIALECT_LABELS[value]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => void runCheck()}
            disabled={status === "checking" || !hasContent}
          >
            {status === "checking" ? (
              <>
                <Icon name="Loader2" size={12} className="animate-spin" />
                Checking…
              </>
            ) : (
              <>
                <Icon name="CheckCheck" size={12} />
                {status === "idle" ? "Check content" : "Re-check"}
              </>
            )}
          </Button>
        </div>
      </div>

      {status === "idle" && (
        <p className="mt-1.5 text-[11px] text-ink-subtle">
          Finds typos, grammar slips and readability problems. Content is analysed on your
          own API server.
        </p>
      )}

      {status === "checking" && (
        <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-ink-subtle">
          <Icon name="Loader2" size={11} className="animate-spin" />
          Reading the content…
        </p>
      )}

      {status === "error" && (
        <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-danger">
          <Icon name="AlertCircle" size={11} />
          {error ?? "Could not check this content right now."}
        </p>
      )}

      {status === "done" && result && (
        <div className="mt-2 space-y-2">
          <ScoreCard result={result} />

          <p
            className={cn(
              "flex flex-wrap items-center gap-1.5 text-[11px]",
              result.counts.total === 0 ? "text-success" : "text-ink-soft"
            )}
          >
            <Icon name={result.counts.total === 0 ? "CheckCircle" : "Info"} size={12} />
            {summaryText(result)}
            {isStale && (
              <span className="text-ink-subtle">Content changed since this check.</span>
            )}
          </p>

          {result.truncated && (
            <p className="flex items-center gap-1.5 text-[11px] text-warning">
              <Icon name="AlertTriangle" size={11} />
              Only the first part of this content was checked.
            </p>
          )}

          {result.counts.total > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {(["all", "spelling", "grammar", "style"] as CategoryFilter[]).map((key) => {
                const count = key === "all" ? result.counts.total : result.counts[key];
                if (key !== "all" && count === 0) return null;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    className={cn(
                      "rounded-full border px-2 py-0.5 text-[10.5px] font-medium transition-colors",
                      filter === key
                        ? "border-brand/40 bg-brand-soft text-ink"
                        : "border-line bg-surface text-ink-subtle hover:bg-surface-muted"
                    )}
                  >
                    {CATEGORY_LABELS[key]} {count}
                  </button>
                );
              })}
            </div>
          )}

          {visibleIssues.length > 0 && (
            <ul className="max-h-72 overflow-auto rounded-md border border-line bg-surface">
              {visibleIssues.map((issue, index) => (
                <IssueRow
                  key={`${issue.rule}-${issue.offset}-${index}`}
                  issue={issue}
                  onApply={
                    canApplyFixes && issue.htmlOffset !== null
                      ? (suggestion) => applySingleFix(issue, suggestion)
                      : null
                  }
                />
              ))}
            </ul>
          )}

          {filteredIssues.length > visibleIssues.length && (
            <p className="text-[11px] text-ink-subtle">
              Showing the first {visibleIssues.length} of {filteredIssues.length} issues.
            </p>
          )}

          {result.rules.length > 0 && (
            <details className="rounded-md border border-line bg-surface px-3 py-2">
              <summary className="cursor-pointer text-[11px] font-medium text-ink-soft">
                Rule breakdown
              </summary>
              <ul className="mt-1.5 flex flex-wrap gap-1.5">
                {result.rules.map((rule) => (
                  <li
                    key={rule.rule}
                    className={cn(
                      "rounded px-1.5 py-0.5 text-[10.5px] font-medium",
                      CATEGORY_STYLES[rule.category]
                    )}
                    title={rule.rule}
                  >
                    {rule.kind} · {rule.count}
                  </li>
                ))}
              </ul>
            </details>
          )}

          {canApplyFixes && fixable.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="secondary" size="xs" onClick={applyAllFixes}>
                <Icon name="Check" size={12} />
                Apply {fixable.length} {fixable.length === 1 ? "fix" : "fixes"}
              </Button>
              <span className="text-[11px] text-ink-subtle">
                {filter === "all" ? "All" : CATEGORY_LABELS[filter]} suggestions only.
                Review the editor afterwards.
              </span>
            </div>
          )}

          {appliedNote && (
            <p className="flex items-center gap-1.5 text-[11px] text-success">
              <Icon name="CheckCircle" size={11} />
              {appliedNote}
            </p>
          )}

          {!canApplyFixes && visibleIssues.length > 0 && (
            <p className="text-[11px] text-ink-subtle">
              Fix these in the editor — suggestions are advisory and are not applied
              automatically.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

