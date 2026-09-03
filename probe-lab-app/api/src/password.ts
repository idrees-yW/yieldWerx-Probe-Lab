/*
 * scrypt password hashing — faithful port of packages/domain/src/password.ts.
 * Format: scrypt-v1$<salt-hex>$<hash-hex>
 */
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);
const KEY_LENGTH = 64;
const FORMAT = 'scrypt-v1';

/*
 * A well-formed encoded hash that no password can ever match.
 *
 * Sign-in verifies against this when the submitted username matches no account,
 * so both branches spend the same scrypt and the clock stops answering the
 * question the 401 deliberately refuses. Built from random bytes at import
 * rather than written as a literal: there is no password behind it to leak, to
 * commit, or to accidentally reuse, and a hash literal in a source file is
 * exactly the shape a secret scanner is right to be unhappy about.
 *
 * The 64 random bytes stand in for a derived key, so `verifyPassword` clears its
 * format and length checks, runs the full derivation, and fails at
 * `timingSafeEqual` — the same work the present-account branch does.
 */
export const ABSENT_ACCOUNT_HASH = `${FORMAT}$${randomBytes(16).toString('hex')}$${randomBytes(
  KEY_LENGTH,
).toString('hex')}`;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derivedKey = (await scrypt(password, salt, KEY_LENGTH)) as Buffer;
  return `${FORMAT}$${salt.toString('hex')}$${derivedKey.toString('hex')}`;
}

export async function verifyPassword(password: string, encodedHash: string): Promise<boolean> {
  const [format, saltHex, hashHex, extra] = encodedHash.split('$');
  if (format !== FORMAT || !saltHex || !hashHex || extra !== undefined) return false;

  try {
    const expected = Buffer.from(hashHex, 'hex');
    if (expected.length !== KEY_LENGTH) return false;
    const actual = (await scrypt(password, Buffer.from(saltHex, 'hex'), KEY_LENGTH)) as Buffer;
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}
