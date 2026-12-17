export type TranslateVars = Record<string, string | number>;

/** Replace {name} placeholders; unknown placeholders are left visible so gaps are obvious. */
export function interpolate(template: string, vars?: TranslateVars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** Placeholder names used in a template (for dictionary parity tests). */
export function placeholders(template: string): string[] {
  return Array.from(template.matchAll(/\{(\w+)\}/g), (m) => m[1]).sort();
}
