"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { checkContentQuality } from "@/lib/content-quality-api";
import type {
  ContentIssue,
  ContentIssueCategory,
  ContentQualityResult,
} from "@/lib/content-quality-types";
import { cn } from "@/lib/utils";

type CheckStatus = "idle" | "checking" | "done" | "error";

const MAX_VISIBLE_ISSUES = 60;

const CATEGORY_STYLES: Record<ContentIssueCategory, string> = {
  spelling: "bg-danger-soft text-danger",
  grammar: "bg-warning-soft text-warning",
  style: "bg-surface-muted text-ink-soft",
};

interface ContentQualityPanelProps {
  /** Current editor HTML for the page or blog content field. */
  html: string;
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

function IssueRow({ issue }: { issue: ContentIssue }) {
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
        <span className="text-xs text-ink">{issue.message}</span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 text-xs text-ink-subtle">
        <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink">
          {issue.problem}
        </span>
        {issue.suggestions.length > 0 ? (
          <span className="flex flex-wrap items-center gap-1">
            <Icon name="ChevronRight" size={11} />
            {issue.suggestions.map((suggestion) => (
              <span
                key={suggestion}
                className="rounded bg-success-soft px-1.5 py-0.5 text-[11px] font-medium text-success"
              >
                {suggestion}
              </span>
            ))}
          </span>
        ) : (
          <span className="text-[11px] italic">no suggestion</span>
        )}
      </div>
    </li>
  );
}

/**
 * On-demand spelling and grammar check for page/blog content. Runs against the
 * offline Harper checker on the API server, so content never leaves the
 * deployment.
 */
export default function ContentQualityPanel({
  html,
  className,
}: ContentQualityPanelProps) {
  const [status, setStatus] = useState<CheckStatus>("idle");
  const [result, setResult] = useState<ContentQualityResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checkedHtml, setCheckedHtml] = useState("");

  const hasContent = html.trim().length > 0;
  const isStale = status === "done" && checkedHtml !== html;
  const visibleIssues = result ? result.issues.slice(0, MAX_VISIBLE_ISSUES) : [];

  async function runCheck() {
    setStatus("checking");
    setError(null);
    try {
      const next = await checkContentQuality({ html });
      setResult(next);
      setCheckedHtml(html);
      setStatus("done");
    } catch (err) {
      setResult(null);
      setError(
        err instanceof Error
          ? err.message
          : "Could not check this content right now."
      );
      setStatus("error");
    }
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
        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={runCheck}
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
              {status === "idle" ? "Check content" : "Re-check content"}
            </>
          )}
        </Button>
      </div>

      {status === "idle" && (
        <p className="mt-1.5 text-[11px] text-ink-subtle">
          Checks this field for typos and grammar slips. Content is analysed on
          your own API server.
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
          <p
            className={cn(
              "flex flex-wrap items-center gap-1.5 text-[11px]",
              result.counts.total === 0 ? "text-success" : "text-ink-soft"
            )}
          >
            <Icon
              name={result.counts.total === 0 ? "CheckCircle" : "Info"}
              size={12}
            />
            {summaryText(result)}
            {isStale && (
              <span className="text-ink-subtle">
                Content changed since this check.
              </span>
            )}
          </p>

          {result.truncated && (
            <p className="flex items-center gap-1.5 text-[11px] text-warning">
              <Icon name="AlertTriangle" size={11} />
              Only the first part of this content was checked.
            </p>
          )}

          {visibleIssues.length > 0 && (
            <ul className="max-h-64 overflow-auto rounded-md border border-line bg-surface">
              {visibleIssues.map((issue, index) => (
                <IssueRow
                  key={`${issue.offset}-${issue.kind}-${index}`}
                  issue={issue}
                />
              ))}
            </ul>
          )}

          {result.issues.length > visibleIssues.length && (
            <p className="text-[11px] text-ink-subtle">
              Showing the first {visibleIssues.length} of {result.issues.length}{" "}
              issues.
            </p>
          )}

          {visibleIssues.length > 0 && (
            <p className="text-[11px] text-ink-subtle">
              Fix these in the editor — suggestions are advisory and are not
              applied automatically.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
