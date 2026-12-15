import { Fragment, type ReactNode } from "react";

import { parseInlineText, type InlineStyle, type InlineTextRun } from "@/lib/inline-text";

const elements = {
  bold: "strong",
  italic: "em",
  underline: "u",
  strike: "s",
} as const satisfies Record<InlineStyle, string>;

export function resolveInlineHref(href: string): string {
  return href.startsWith("/") ? `${import.meta.env.BASE_URL}${href.slice(1)}` : href;
}

export function renderInlineCopy(content: ReactNode, { links = true } = {}): ReactNode {
  if (typeof content !== "string") return content;
  return renderInlineRuns(parseInlineText(content), links);
}

export function renderInlineRuns(runs: InlineTextRun[], links = true): ReactNode {
  const hasLineBreak = runs.some(({ text }) => /[\r\n]/.test(text));
  if (!hasLineBreak && runs.every(({ styles, link }) => styles.length === 0 && !link)) {
    return runs.map(({ text }) => text).join("");
  }

  const content = runs.map(({ text, styles, link }, index) => {
    let content: ReactNode = text;
    if (link) {
      content = renderInlineRuns(link.label, false);
      if (links) {
        content = (
          <a
            href={resolveInlineHref(link.href)}
            data-inline-link
            className="text-primary underline underline-offset-4 in-[.bg-inverse]:text-inherit"
          >
            {content}
          </a>
        );
      }
    }

    return (
      <Fragment key={index}>
        {styles.reduceRight<ReactNode>((children, style) => {
          const Element = elements[style];
          return <Element>{children}</Element>;
        }, content)}
      </Fragment>
    );
  });

  return hasLineBreak ? <span className="whitespace-pre-line">{content}</span> : content;
}
