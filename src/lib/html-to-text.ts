const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  apos: "'",
  gt: ">",
  hellip: "…",
  ldquo: "“",
  lsquo: "‘",
  lt: "<",
  mdash: "—",
  nbsp: " ",
  ndash: "–",
  quot: '"',
  rdquo: "”",
  rsquo: "’",
  shy: "",
};

/** Elements whose content must never be grammar checked (code, scripts, media). */
const SKIP_TAGS = new Set([
  "code",
  "iframe",
  "noscript",
  "object",
  "pre",
  "script",
  "style",
  "svg",
  "template",
  "video",
]);

/** Elements that start a new paragraph of prose. */
const BLOCK_TAGS = new Set([
  "address",
  "article",
  "aside",
  "blockquote",
  "dd",
  "div",
  "dl",
  "dt",
  "fieldset",
  "figcaption",
  "figure",
  "footer",
  "form",
  "header",
  "hr",
  "main",
  "nav",
  "ol",
  "p",
  "section",
  "table",
  "tbody",
  "tfoot",
  "thead",
  "tr",
  "ul",
]);

const HEADING_TAGS = new Set(["h1", "h2", "h3", "h4", "h5", "h6"]);

/**
 * Text extracted from editor HTML together with a map back into the HTML.
 *
 * `htmlStart[i]` / `htmlEnd[i]` describe the slice of the original HTML that
 * produced character `i`. Both are `-1` for characters the extractor invented
 * (paragraph breaks, list bullets, heading markers), which means an automatic
 * fix cannot be applied to them.
 */
export interface ExtractedContentText {
  text: string;
  htmlStart: Int32Array;
  htmlEnd: Int32Array;
}

function decodeEntity(entity: string): string | null {
  if (entity.startsWith("#x") || entity.startsWith("#X")) {
    const code = Number.parseInt(entity.slice(2), 16);
    return Number.isFinite(code) ? String.fromCodePoint(code) : null;
  }
  if (entity.startsWith("#")) {
    const code = Number.parseInt(entity.slice(1), 10);
    return Number.isFinite(code) ? String.fromCodePoint(code) : null;
  }
  return NAMED_ENTITIES[entity.toLowerCase()] ?? null;
}

function isSpace(ch: string): boolean {
  return ch === " " || ch === "\t" || ch === "\u00a0" || ch === "\u200b" || ch === "\ufeff";
}

function isLineBreak(ch: string): boolean {
  return ch === "\n" || ch === "\r";
}

/**
 * Converts rich text editor HTML into Markdown-ish prose the checker understands
 * and records where every character came from, so suggested fixes can be applied
 * straight back onto the stored HTML.
 */
export function extractCheckableText(html: string): ExtractedContentText {
  if (!html) {
    return { text: "", htmlStart: new Int32Array(0), htmlEnd: new Int32Array(0) };
  }

  const chars: string[] = [];
  const starts: number[] = [];
  const ends: number[] = [];

  const push = (value: string, start: number, end: number) => {
    for (const ch of value) {
      chars.push(ch);
      starts.push(start);
      ends.push(end);
    }
  };
  const pushGenerated = (value: string) => push(value, -1, -1);

  const length = html.length;
  let index = 0;

  while (index < length) {
    const ch = html[index];

    if (ch === "<") {
      if (html.startsWith("<!--", index)) {
        const close = html.indexOf("-->", index + 4);
        index = close === -1 ? length : close + 3;
        continue;
      }

      const tagEnd = html.indexOf(">", index + 1);
      if (tagEnd === -1) {
        push(html.slice(index), index, length);
        break;
      }

      const rawTag = html.slice(index, tagEnd + 1);
      const nameMatch = /^<\s*\/?\s*([a-zA-Z][a-zA-Z0-9:-]*)/.exec(rawTag);
      const tagName = (nameMatch?.[1] ?? "").toLowerCase();
      const isClosing = /^<\s*\//.test(rawTag);
      const isSelfClosing = /\/\s*>$/.test(rawTag);

      if (SKIP_TAGS.has(tagName) && !isClosing && !isSelfClosing) {
        const closeIndex = html.toLowerCase().indexOf(`</${tagName}`, tagEnd + 1);
        const closeEnd = closeIndex === -1 ? -1 : html.indexOf(">", closeIndex);
        index = closeEnd === -1 ? length : closeEnd + 1;
        pushGenerated("\n\n");
        continue;
      }

      if (tagName === "br") {
        pushGenerated("\n");
      } else if (HEADING_TAGS.has(tagName)) {
        if (isClosing) {
          pushGenerated("\n\n");
        } else {
          pushGenerated(`${"#".repeat(Number(tagName.slice(1)) || 1)} `);
        }
      } else if (tagName === "li") {
        if (!isClosing) pushGenerated("\n- ");
      } else if (tagName === "td" || tagName === "th") {
        pushGenerated(" | ");
      } else if (BLOCK_TAGS.has(tagName)) {
        pushGenerated("\n\n");
      }

      index = tagEnd + 1;
      continue;
    }

    if (ch === "&") {
      const entity = /^&(#x?[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);/.exec(html.slice(index, index + 12));
      if (entity) {
        const decoded = decodeEntity(entity[1]);
        if (decoded !== null) {
          push(decoded, index, index + entity[0].length);
          index += entity[0].length;
          continue;
        }
      }
    }

    push(ch, index, index + 1);
    index += 1;
  }

  // Collapse whitespace: runs of spaces become one space, runs of line breaks
  // become at most one blank line, and the document is trimmed.
  const outChars: string[] = [];
  const outStarts: number[] = [];
  const outEnds: number[] = [];
  let pendingSpaces = false;
  let pendingBreaks = 0;

  const emit = (value: string, start: number, end: number) => {
    outChars.push(value);
    outStarts.push(start);
    outEnds.push(end);
  };
  const trailingBreaks = () => {
    let count = 0;
    for (let i = outChars.length - 1; i >= 0 && outChars[i] === "\n"; i -= 1) count += 1;
    return count;
  };

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];

    if (isLineBreak(ch)) {
      pendingBreaks += 1;
      pendingSpaces = false;
      continue;
    }
    if (isSpace(ch)) {
      pendingSpaces = true;
      continue;
    }

    if (outChars.length > 0) {
      if (pendingBreaks > 0) {
        const wanted = Math.min(pendingBreaks, 2);
        const existing = trailingBreaks();
        for (let n = existing; n < wanted; n += 1) emit("\n", -1, -1);
      } else if (pendingSpaces && outChars[outChars.length - 1] !== "\n") {
        emit(" ", -1, -1);
      }
    }
    pendingBreaks = 0;
    pendingSpaces = false;
    emit(ch, starts[i], ends[i]);
  }

  return {
    text: outChars.join(""),
    htmlStart: Int32Array.from(outStarts),
    htmlEnd: Int32Array.from(outEnds),
  };
}

/**
 * Converts rich text editor HTML into readable plain text so spell/grammar
 * checkers can inspect the actual words instead of markup.
 */
export function htmlToPlainText(html: string): string {
  return extractCheckableText(html).text;
}

/** Counts words in plain text. */
export function countPlainTextWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}
