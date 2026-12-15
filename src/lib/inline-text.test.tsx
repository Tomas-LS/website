import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { renderInlineCopy } from "@/components/site/inline-copy";
import { parseInlineText, plainInlineText, sliceInlineText } from "./inline-text";

describe("inline formatting for authored copy", () => {
  const styles = [
    ["*", "bold"],
    ["_", "italic"],
    ["~", "strike"],
    ["__", "underline"],
  ] as const;

  it("recognizes each style and every combination, including triple underscores", () => {
    for (let mask = 1; mask < 2 ** styles.length; mask++) {
      const selected = styles.filter((_, index) => mask & (1 << index));
      const opening = selected.map(([marker]) => marker).join("");
      const closing = [...selected]
        .reverse()
        .map(([marker]) => marker)
        .join("");
      const [run] = parseInlineText(`${opening}sample${closing}`);
      expect(run?.text).toBe("sample");
      expect(new Set(run?.styles)).toEqual(new Set(selected.map(([, style]) => style)));
    }
    expect(parseInlineText("___sample___")).toEqual([
      { text: "sample", styles: ["underline", "italic"] },
    ]);
    expect(parseInlineText("__first _both___")).toEqual([
      { text: "first ", styles: ["underline"] },
      { text: "both", styles: ["underline", "italic"] },
    ]);
  });

  it("keeps literal markers and gives text-only fields the visible wording", () => {
    expect(plainInlineText(String.raw`\*literal\* api_key 2 * 3 and _unclosed`)).toBe(
      "*literal* api_key 2 * 3 and _unclosed",
    );
    expect(plainInlineText("*Hello*\n___there___ and ~old~")).toBe("Hello\nthere and old");
    expect(parseInlineText("*engineer_test@example.com*")).toEqual([
      { text: "engineer_test@example.com", styles: ["bold"] },
    ]);
  });

  it("preserves styles across a displayed-text slice, without interpreting HTML", () => {
    const runs = parseInlineText("*___two words___*");
    expect(sliceInlineText(runs, 4, 9)).toEqual([
      { text: "words", styles: ["bold", "underline", "italic"] },
    ]);
    const { container } = render(<p>{renderInlineCopy("*___~<img>~___*")}</p>);
    expect(container.querySelector("strong u em s")).toHaveTextContent("<img>");
    expect(container.querySelector("img")).toBeNull();
  });

  it("preserves authored line and paragraph breaks even in a container with default whitespace", () => {
    const copy = "First\n*Second\nline*\n\n[Companion project](/projects/part-2)";
    const { container } = render(<p>{renderInlineCopy(copy)}</p>);
    const text = container.querySelector("p > span");
    expect(text).toHaveClass("whitespace-pre-line");
    expect(text?.textContent).toBe("First\nSecond\nline\n\nCompanion project");
    expect(text?.querySelector("strong")?.textContent).toBe("Second\nline");
    expect(screen.getByRole("link", { name: "Companion project" })).toBeInTheDocument();
  });

  it("renders a single styled link and respects the deployment base path", () => {
    vi.stubEnv("BASE_URL", "/website/");
    try {
      const copy = "*Read [the _companion_ project](/projects/part-2).*";
      const { rerender } = render(<p>{renderInlineCopy(copy)}</p>);
      const link = screen.getByRole("link", { name: "the companion project" });
      expect(link).toHaveAttribute("href", "/website/projects/part-2");
      expect(link.querySelector("em")).toHaveTextContent("companion");
      expect(link.closest("strong")).not.toBeNull();
      expect(plainInlineText(copy)).toBe("Read the companion project.");

      rerender(<button>{renderInlineCopy(copy, { links: false })}</button>);
      expect(screen.queryByRole("link")).not.toBeInTheDocument();
      expect(screen.getByRole("button")).toHaveTextContent("Read the companion project.");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("uses HTTPS for bare domains, keeps URL punctuation, and leaves invalid links as text", () => {
    const copy = "[Example](example.com/_path_(detail)?x=1#item) [Invalid](javascript:alert(1))";
    render(<p>{renderInlineCopy(copy)}</p>);
    expect(screen.getByRole("link", { name: "Example" })).toHaveAttribute(
      "href",
      "https://example.com/_path_(detail)?x=1#item",
    );
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(
      screen.getByText("[Invalid](javascript:alert(1))", { exact: false }),
    ).toBeInTheDocument();
  });
});
