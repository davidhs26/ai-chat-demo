const TITLE_BOLD_RE = /^(?:#+\s*)?\*\*(.+?)\*\*$/;
const TITLE_HEADING_RE = /^#+\s+(.+)$/;

/** First heading from a reasoning-summary markdown trace, or `fallback`. */
export function extractMarkdownTitle(
  markdown: string,
  fallback = 'Thinking',
): string {
  const firstLine = markdown.trimStart().split('\n', 1)[0].trim();
  const bold = TITLE_BOLD_RE.exec(firstLine);
  if (bold) {
    return bold[1].trim();
  }
  const heading = TITLE_HEADING_RE.exec(firstLine);
  if (heading) {
    return heading[1].trim();
  }
  return fallback;
}
