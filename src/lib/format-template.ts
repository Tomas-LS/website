import { plainInlineText } from "./inline-text";

export function formatTemplate(template: string, values: Record<string, string>) {
  const formatted = Object.entries(values).reduce(
    (result, [key, value]) => result.replaceAll(`{${key}}`, () => value),
    template,
  );
  return plainInlineText(formatted);
}
