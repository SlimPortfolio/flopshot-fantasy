import "server-only";
import { randomInt } from "node:crypto";

// Omits look-alike characters (0/O, 1/I/L) so codes are easy to read aloud.
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function generateCode(length = 6) {
  let code = "";
  for (let i = 0; i < length; i++) {
    code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  }
  return code;
}

/** True for a MongoDB duplicate-key (unique index) error. */
export function isDuplicateKeyError(error: unknown) {
  return (error as { code?: number })?.code === 11000;
}
