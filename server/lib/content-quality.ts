import type { Lint, LocalLinter } from "harper.js";
import { countPlainTextWords, htmlToPlainText } from "../../src/lib/html-to-text";
import type {
  ContentIssue,
  ContentIssueCategory,
  ContentQualityResult,
} from "../../src/lib/content-quality-types";

/** Longest slice of content we hand to the checker. */
const MAX_CHARACTERS = 120_000;
/** Upper bound on returned findings so a noisy draft cannot flood the UI. */
const MAX_ISSUES = 250;

const SPELLING_KINDS = new Set([
  "Capitalization",
  "Eggcorn",
  "Malapropism",
  "Spelling",
  "Typo",
]);

const GRAMMAR_KINDS = new Set([
  "Agreement",
  "BoundaryError",
  "Formatting",
  "Grammar",
  "Nonstandard",
  "Punctuation",
  "Regionalism",
  "Usage",
  "WordChoice",
  "WordOrder",
]);

let linterPromise: Promise<LocalLinter> | null = null;

/**
 * Harper runs as WebAssembly inside the API process, so no external grammar
 * service, Python runtime, or network access is required. The module is loaded
 * once and reused for every request.
 */
async function getLinter(): Promise<LocalLinter> {
  if (!linterPromise) {
    linterPromise = (async () => {
      const { LocalLinter: Linter } = await import("harper.js");
      const { binaryInlined } = await import("harper.js/binaryInlined");
      const linter = new Linter({ binary: binaryInlined });
      await linter.setup();
      return linter;
    })().catch((error: unknown) => {
      linterPromise = null;
      throw error;
    });
  }
  return linterPromise;
}

/** Loads the WebAssembly grammar checker ahead of the first request. */
export function warmContentQuality(): void {
  getLinter().catch(() => {
    // Warming up is best-effort; the route retries lazily on first use.
  });
}

function categorize(kind: string): ContentIssueCategory {
  if (SPELLING_KINDS.has(kind)) return "spelling";
  if (GRAMMAR_KINDS.has(kind)) return "grammar";
  return "style";
}

function toIssue(lint: Lint): ContentIssue {
  const span = lint.span();
  const offset = span.start;
  const length = Math.max(span.end - span.start, 0);
  span.free();

  const suggestions: string[] = [];
  for (const suggestion of lint.suggestions()) {
    const replacement = suggestion.get_replacement_text().trim();
    if (replacement && !suggestions.includes(replacement)) {
      suggestions.push(replacement);
    }
    suggestion.free();
  }

  const kind = lint.lint_kind_pretty();
  return {
    kind,
    message: lint.message(),
    problem: lint.get_problem_text(),
    offset,
    length,
    suggestions: suggestions.slice(0, 4),
    category: categorize(kind),
  };
}

/** Converts either editor HTML or plain text into checker input. */
export function toCheckableText(input: { html?: string; text?: string }): string {
  if (typeof input.html === "string" && input.html.trim()) {
    return htmlToPlainText(input.html);
  }
  return (input.text ?? "").replace(/\r\n/g, "\n").trim();
}

/** Runs the offline spell/grammar checker over page or blog content. */
export async function checkContent(input: {
  html?: string;
  text?: string;
}): Promise<ContentQualityResult> {
  const plainText = toCheckableText(input);
  const counts = { spelling: 0, grammar: 0, style: 0, total: 0 };

  if (!plainText) {
    return { issues: [], counts, words: 0, truncated: false };
  }

  const truncated = plainText.length > MAX_CHARACTERS;
  const text = truncated ? plainText.slice(0, MAX_CHARACTERS) : plainText;
  const linter = await getLinter();
  const lints = await linter.lint(text, { language: "plaintext", dedup: true });

  const issues: ContentIssue[] = [];
  try {
    for (const lint of lints) {
      if (issues.length >= MAX_ISSUES) break;
      const issue = toIssue(lint);
      if (!issue.problem.trim()) continue;
      counts[issue.category] += 1;
      issues.push(issue);
    }
  } finally {
    for (const lint of lints) lint.free();
  }

  counts.total = issues.length;

  return {
    issues,
    counts,
    words: countPlainTextWords(text),
    truncated,
  };
}
