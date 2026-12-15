export type InlineStyle = "bold" | "italic" | "underline" | "strike";

type InlineLink = { href: string; label: InlineTextRun[] };

export type InlineTextRun = { text: string; styles: InlineStyle[]; link?: InlineLink };

type Delimiter = { text: string; style: InlineStyle; paired: boolean };

const delimiters: Record<string, InlineStyle | undefined> = {
  "*": "bold",
  _: "italic",
  __: "underline",
  "~": "strike",
};

function linkHref(destination: string): string | undefined {
  if (destination.includes("\\")) return;
  if (destination.startsWith("#") || /^\/(?!\/)/.test(destination)) return destination;

  const isWebUrl = /^https?:\/\//i.test(destination);
  const isBareDomain = /^[\w-]+(?:\.[\w-]+)+(?::\d+)?(?=[/?#]|$)/.test(destination);
  if (!isWebUrl && !isBareDomain) return;

  const href = isWebUrl ? destination : `https://${destination}`;
  return URL.canParse(href) ? href : undefined;
}

/** Parse formatting and links in authored copy without interpreting HTML. */
export function parseInlineText(text: string): InlineTextRun[] {
  const parts: (string | Delimiter | InlineLink)[] = [];
  const openings = new Map<InlineStyle, Delimiter>();
  let end = 0;

  for (const match of text.matchAll(
    /\\[\\*_~[\]]|\[([^[\]\r\n]+)\]\(((?:[^\s()]|\([^\s()]*\))+)\)|\*+|_+|~+/gu,
  )) {
    const [token, label, destination] = match;
    const start = match.index;
    parts.push(text.slice(end, start));
    end = start + token.length;

    if (token.startsWith("\\")) {
      parts.push(token.slice(1));
      continue;
    }

    if (label !== undefined && destination !== undefined) {
      const href = label.trim() && linkHref(destination);
      parts.push(href ? { href, label: parseInlineText(label) } : token);
      continue;
    }

    const previous = text[start - 1] ?? "";
    const following = text[end] ?? "";
    if (
      token.startsWith("_") &&
      /[\p{L}\p{N}]/u.test(previous) &&
      /[\p{L}\p{N}]/u.test(following)
    ) {
      parts.push(token);
      continue;
    }

    const canOpen = /\S/.test(following);
    const canClose = /\S/.test(previous);
    for (const marker of token === "___" ? ["__", "_"] : [token]) {
      const style = delimiters[marker];
      if (!style) {
        parts.push(marker);
        continue;
      }

      const opening = openings.get(style);
      const delimiter = { text: marker, style, paired: false };
      parts.push(delimiter);
      if (canClose && opening) {
        opening.paired = delimiter.paired = true;
        openings.delete(style);
      } else if (canOpen) {
        openings.set(style, delimiter);
      }
    }
  }
  parts.push(text.slice(end));

  const runs: InlineTextRun[] = [];
  const styles = new Set<InlineStyle>();
  let currentRun: InlineTextRun | undefined;
  for (const part of parts) {
    if (typeof part !== "string" && "href" in part) {
      runs.push({
        text: part.label.map((run) => run.text).join(""),
        styles: [...styles],
        link: part,
      });
      currentRun = undefined;
    } else if (typeof part !== "string" && part.paired) {
      if (!styles.delete(part.style)) styles.add(part.style);
      currentRun = undefined;
    } else {
      const value = typeof part === "string" ? part : part.text;
      if (!value) continue;
      if (currentRun) {
        currentRun.text += value;
      } else {
        currentRun = { text: value, styles: [...styles] };
        runs.push(currentRun);
      }
    }
  }
  return runs;
}

export function plainInlineText(text: string): string {
  return parseInlineText(text)
    .map((run) => run.text)
    .join("");
}

/** Slice by offsets in the displayed text, retaining the styles on each run. */
export function sliceInlineText(
  runs: InlineTextRun[],
  start: number,
  end: number,
): InlineTextRun[] {
  let offset = 0;
  return runs.flatMap((run) => {
    const from = Math.max(0, start - offset);
    const to = Math.max(0, end - offset);
    offset += run.text.length;
    const text = run.text.slice(from, to);
    if (!text) return [];
    if (!run.link) return [{ ...run, text }];
    return [
      { ...run, text, link: { ...run.link, label: sliceInlineText(run.link.label, from, to) } },
    ];
  });
}
