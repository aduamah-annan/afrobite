// ==================================================================
// clean.ts – Tidy up text typed by the customer (step 2)
// ------------------------------------------------------------------
// Pure functions, no Deno/Node APIs: tested with `node --test` and
// `deno test`. Cleaning never changes spelling or capitalisation of
// names; it only removes things that should never be stored.
// ==================================================================

// Control characters (except normal whitespace, which is collapsed below)
// and invisible zero-width characters / byte-order marks.
const INVISIBLE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u200B-\u200F\u2028\u2029\u2060\uFEFF]/g;

/** Trim, remove invisible characters, collapse runs of spaces/tabs/new lines into one space. */
export function cleanText(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .normalize("NFC")
    .replace(INVISIBLE, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Clean + lowercase. "  Ama.Mensah@Example.COM " -> "ama.mensah@example.com" */
export function cleanEmail(value: unknown): string {
  return cleanText(value).replace(/\s/g, "").toLowerCase();
}

/**
 * Phone numbers keep only digits, plus a leading "+" if there was one.
 * "+233 (24) 123-4567" -> "+233241234567"
 */
export function cleanPhone(value: unknown): string {
  const text = cleanText(value);
  const plus = text.startsWith("+") ? "+" : "";
  return plus + text.replace(/\D/g, "");
}

/** Number of digits in an already-cleaned phone number. */
export const phoneDigits = (phone: string): number => phone.replace(/\D/g, "").length;
