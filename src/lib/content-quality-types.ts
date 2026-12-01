/** Grouping used by the UI when it renders grammar/spelling findings. */
export type ContentIssueCategory = "spelling" | "grammar" | "style";

/** A single spelling or grammar problem found in page or blog content. */
export interface ContentIssue {
  /** Underlying rule family, e.g. "Spelling", "Grammar", "Punctuation". */
  kind: string;
  /** Human readable explanation of the problem. */
  message: string;
  /** The exact text that was flagged. */
  problem: string;
  /** Character offset of `problem` inside the plain-text version of the content. */
  offset: number;
  /** Length of the flagged text in characters. */
  length: number;
  /** Replacement candidates, best first. May be empty. */
  suggestions: string[];
  /** Coarse grouping derived from `kind`. */
  category: ContentIssueCategory;
}

/** Response body of `POST /api/content-quality/check`. */
export interface ContentQualityResult {
  issues: ContentIssue[];
  counts: {
    spelling: number;
    grammar: number;
    style: number;
    total: number;
  };
  /** Number of words that were checked. */
  words: number;
  /** True when the content was longer than the checker limit and got trimmed. */
  truncated: boolean;
}
