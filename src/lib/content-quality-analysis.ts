import type { ContentQualityGrade } from "./content-quality-types";

/** Readability measurements derived from the checked prose. */
export interface ContentReadabilityStats {
  characters: number;
  words: number;
  sentences: number;
  paragraphs: number;
  syllables: number;
  averageWordsPerSentence: number;
  longestSentenceWords: number;
  readingTimeMinutes: number;
  /** Flesch reading ease, 0 (very hard) to 100 (very easy). */
  readingEase: number;
  /** Approximate US grade level needed to read the text comfortably. */
  gradeLevel: number;
  /** Sentences containing a likely passive construction. */
  passiveVoiceCount: number;
}

const MARKDOWN_NOISE = /[#*_>`~]/g;

const PASSIVE_VOICE =
  /\b(?:is|are|was|were|be|been|being|am)\s+(?:\w+ly\s+)?(?:\w+(?:ed|en)|shown|done|made|given|taken|written|seen|known|held|built|sent|found|kept|left|told|brought|thought|bought|caught|chosen|driven|grown|heard|met|paid|put|read|run|said|sold|spent|stood|taught|understood|won)\b/gi;

/** Splits prose into sentences, tolerating markdown headings and list items. */
function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?…])["'”’)\]]*\s+|\n+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => /[a-z0-9]/i.test(sentence));
}

/** Rough syllable estimate that is good enough for Flesch scoring. */
export function countSyllables(word: string): number {
  const clean = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!clean) return 0;
  if (clean.length <= 3) return 1;

  const groups = clean
    .replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "")
    .replace(/^y/, "")
    .match(/[aeiouy]{1,2}/g);

  return Math.max(groups ? groups.length : 1, 1);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Measures length, readability and passive-voice usage of the checked text. */
export function analyzeContentText(text: string): ContentReadabilityStats {
  const prose = text.replace(MARKDOWN_NOISE, " ").replace(/\s+/g, " ").trim();
  const words = prose ? prose.split(" ").filter((word) => /[a-z0-9]/i.test(word)) : [];
  const sentences = splitSentences(text);
  const paragraphs = text
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter((block) => /[a-z0-9]/i.test(block));

  const syllables = words.reduce((total, word) => total + countSyllables(word), 0);
  const sentenceWordCounts = sentences.map(
    (sentence) => sentence.replace(MARKDOWN_NOISE, " ").split(/\s+/).filter(Boolean).length,
  );

  const wordCount = words.length;
  const sentenceCount = Math.max(sentences.length, wordCount > 0 ? 1 : 0);
  const averageWordsPerSentence = sentenceCount > 0 ? wordCount / sentenceCount : 0;
  const longestSentenceWords = sentenceWordCounts.length > 0 ? Math.max(...sentenceWordCounts) : 0;

  const wordsPerSentence = sentenceCount > 0 ? wordCount / sentenceCount : 0;
  const syllablesPerWord = wordCount > 0 ? syllables / wordCount : 0;
  const readingEase =
    wordCount > 0
      ? clamp(206.835 - 1.015 * wordsPerSentence - 84.6 * syllablesPerWord, 0, 100)
      : 0;
  const gradeLevel =
    wordCount > 0 ? clamp(0.39 * wordsPerSentence + 11.8 * syllablesPerWord - 15.59, 0, 20) : 0;

  const passiveVoiceCount = wordCount > 0 ? (prose.match(PASSIVE_VOICE)?.length ?? 0) : 0;

  return {
    characters: text.length,
    words: wordCount,
    sentences: sentenceCount,
    paragraphs: paragraphs.length,
    syllables,
    averageWordsPerSentence: Math.round(averageWordsPerSentence * 10) / 10,
    longestSentenceWords,
    readingTimeMinutes: Math.round((wordCount / 225) * 10) / 10,
    readingEase: Math.round(readingEase),
    gradeLevel: Math.round(gradeLevel),
    passiveVoiceCount,
  };
}

/** Blends issue density, sentence length and readability into a 0-100 score. */
export function computeContentScore(input: {
  words: number;
  totalIssues: number;
  averageWordsPerSentence: number;
  readingEase: number;
}): { score: number; grade: ContentQualityGrade; issuesPerHundredWords: number } {
  const { words, totalIssues, averageWordsPerSentence, readingEase } = input;
  // Short snippets would otherwise look catastrophically bad, so the density is
  // measured against a floor of 80 words.
  const effectiveWords = Math.max(words, 80);
  const issuesPerHundredWords = words > 0 ? (totalIssues / words) * 100 : 0;

  if (words === 0) {
    return { score: 100, grade: "excellent", issuesPerHundredWords: 0 };
  }

  const issuePenalty = clamp((totalIssues / effectiveWords) * 100 * 7, 0, 65);
  const sentencePenalty = clamp((averageWordsPerSentence - 22) * 1.5, 0, 12);
  const readabilityPenalty = clamp((55 - readingEase) * 0.3, 0, 12);

  const score = Math.round(clamp(100 - issuePenalty - sentencePenalty - readabilityPenalty, 0, 100));
  const grade: ContentQualityGrade =
    score >= 90 ? "excellent" : score >= 78 ? "good" : score >= 60 ? "fair" : "needs-work";

  return {
    score,
    grade,
    issuesPerHundredWords: Math.round(issuesPerHundredWords * 10) / 10,
  };
}
