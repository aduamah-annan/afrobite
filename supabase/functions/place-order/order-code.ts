// ==================================================================
// order-code.ts – The short code the customer shows at pickup (step 5)
// ------------------------------------------------------------------
// "AFB-" + 5 characters. No lookalikes (no O/0, no I/1), so it is easy to
// read out at the counter. 32 characters ^ 5 = about 33.5 million codes.
// The database refuses a code that is already used (unique constraint);
// index.ts then asks for a new one.
// ==================================================================

export const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 24 letters + 8 digits = 32
export const CODE_PATTERN = /^AFB-[A-HJ-NP-Z2-9]{5}$/;

/** Random order code. 256 is a multiple of 32, so every character is equally likely. */
export function newOrderCode(random: (bytes: Uint8Array) => Uint8Array = (b) => crypto.getRandomValues(b)): string {
  const bytes = random(new Uint8Array(5));
  let code = "";
  for (const byte of bytes) code += CODE_ALPHABET[byte % CODE_ALPHABET.length];
  return `AFB-${code}`;
}
