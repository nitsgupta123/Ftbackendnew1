/**
 * Defence-in-depth sanitiser for rich text rendered with
 * `dangerouslySetInnerHTML`. Content is stored HTML (blogs, pages, packages,
 * enquiries), so it must not be able to run script inside the admin panel.
 *
 * This is a conservative strip-list, not a full HTML parser: it removes the
 * dangerous elements, inline event handlers and script URLs that enable
 * stored XSS. Server-side validation still owns the data itself.
 */
const BLOCKED_TAGS =
  /<\/?(script|style|iframe|frame|frameset|object|embed|applet|form|input|button|textarea|select|option|link|meta|base|svg|math|template|noscript)\b[^>]*>/gi;

const EVENT_HANDLER_ATTR = /\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;

const SRCDOC_ATTR = /\ssrcdoc\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;

const UNSAFE_URL_ATTR =
  /\s(href|src|xlink:href|action|formaction|poster|background|data)\s*=\s*(?:"\s*(?:javascript|vbscript|data:text\/html)[^"]*"|'\s*(?:javascript|vbscript|data:text\/html)[^']*'|(?:javascript|vbscript|data:text\/html)[^\s>]*)/gi;

const STYLE_EXPRESSION_ATTR =
  /\sstyle\s*=\s*(?:"[^"]*expression\s*\([^"]*"|'[^']*expression\s*\([^']*')/gi;

export function sanitizeRichHtml(html: string | null | undefined): string {
  if (!html) return "";

  return html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(BLOCKED_TAGS, "")
    .replace(EVENT_HANDLER_ATTR, "")
    .replace(SRCDOC_ATTR, "")
    .replace(UNSAFE_URL_ATTR, ' $1="#"')
    .replace(STYLE_EXPRESSION_ATTR, "");
}

/** Plain-text sanitiser for values echoed into attributes or titles. */
export function sanitizePlainText(value: string | null | undefined): string {
  if (!value) return "";
  return value.replace(/[<>]/g, "");
}
