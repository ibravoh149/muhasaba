// New codes are 8 characters (a letter first, at least one digit, no 0/O/1/I);
// challenges created earlier keep their 6 digits. Mirrors the server's challenge.code.ts.
const CODE = /^(?=.*\d)[A-HJ-NP-Z][A-HJ-NP-Z2-9]{7}$/;
const LEGACY_CODE = /^\d{6}$/;

/** The code in the form the server stores it, or undefined when the text isn't a code. */
export function toJoinCode(text: string | undefined): string | undefined {
  const code = (text ?? '').trim().toUpperCase();
  return CODE.test(code) || LEGACY_CODE.test(code) ? code : undefined;
}
