/** Grouping used by the UI when it renders grammar/spelling findings. */
export type ContentIssueCategory = "spelling" | "grammar" | "style";

/** How aggressive the checker should be. */
export type ContentQualityMode = "standard" | "thorough";

/** English dialect used by the spelling dictionary and regional rules. */
export type ContentDialect = "american" | "british" | "australian" | "canadian" | "indian";

/** Coarse quality band derived from the content score. */
export type ContentQualityGrade = "excellent" | "good" | "fair" | "needs-work";

/** How a suggestion rewrites the flagged text. */
export type ContentSuggestionKind = "replace" | "remove" | "insert";

/** A single spelling or grammar problem found in page or blog content. */
export interface ContentIssue {
  /** Harper rule id, e.g. "The" or "PronounVerbAgreement". */
  rule: string;
  /** Underlying rule family, e.g. "Spelling", "Grammar", "Punctuation". */
  kind: string;
  /** Human readable explanation of the problem. */
  message: string;
  /** Longer explanation of the rule, when Harper provides one. */
  description: string | null;
  /** The exact text that was flagged. */
  problem: string;
  /** Character offset of `problem` inside the checked text. */
  offset: number;
  /** Length of the flagged text in characters. */
  length: number;
  /** Replacement candidates, best first. May be empty. */
  suggestions: string[];
  /** What each suggestion does, aligned with `suggestions`. */
  suggestionKinds: ContentSuggestionKind[];
  /** Offset of the flagged text inside the editor HTML, when a fix can be applied. */
  htmlOffset: number | null;
  /** Length of the flagged text inside the editor HTML. */
  htmlLength: number | null;
  /** Coarse grouping derived from `kind`. */
  category: ContentIssueCategory;
}

/** Readability and length measurements for the checked content. */
export interface ContentQualityStats {
  characters: number;
  words: number;
  sentences: number;
  paragraphs: number;
  averageWordsPerSentence: number;
  longestSentenceWords: number;
  readingTimeMinutes: number;
  /** Flesch reading ease: 0 is dense, 100 is very easy. */
  readingEase: number;
  /** Approximate US grade level. */
  gradeLevel: number;
  passiveVoiceCount: number;
  issuesPerHundredWords: number;
  /** Overall 0-100 content quality score. */
  score: number;
  grade: ContentQualityGrade;
}

/** Issues grouped by Harper rule, used for the rule breakdown in the UI. */
export interface ContentRuleCount {
  rule: string;
  kind: string;
  category: ContentIssueCategory;
  count: number;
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
  rules: ContentRuleCount[];
  stats: ContentQualityStats;
  /** Number of words that were checked. */
  words: number;
  /** True when the content was longer than the checker limit and got trimmed. */
  truncated: boolean;
  mode: ContentQualityMode;
  dialect: ContentDialect;
}
