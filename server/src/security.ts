import {
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  scrypt,
  timingSafeEqual,
} from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, 32);
  return `${salt.toString('hex')}:${key.toString('hex')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, key] = stored.split(':');
  const actual = await scryptAsync(password, Buffer.from(salt, 'hex'), 32);
  return timingSafeEqual(actual, Buffer.from(key, 'hex'));
}

export const newSecret = () => randomBytes(32).toString('base64url');
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

// No 0/O or 1/I/L: these codes are read off a board and typed by hand.
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const newJoinCode = () =>
  Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');

/** The displayed QR code changes this often, so a photo sent to an absent friend goes stale. */
export const QR_WINDOW_MS = 15_000;
const QR_PREFIX = 'PRESENZA';

const sign = (secret: string, sessionId: number, window: number) =>
  createHmac('sha256', secret).update(`${sessionId}.${window}`).digest('base64url').slice(0, 22);

export function makeQr(sessionId: number, secret: string, now: number): string {
  const window = Math.floor(now / QR_WINDOW_MS);
  return `${QR_PREFIX}:${sessionId}.${window}.${sign(secret, sessionId, window)}`;
}

export function parseQr(raw: string) {
  const match = /^PRESENZA:(\d{1,12})\.(\d{1,12})\.([\w-]{22})$/.exec(raw);
  if (!match) return null;
  return { sessionId: Number(match[1]), window: Number(match[2]), signature: match[3] };
}

export function checkQr(
  qr: { sessionId: number; window: number; signature: string },
  secret: string,
  now: number,
): 'ok' | 'expired' | 'invalid' {
  const expected = Buffer.from(sign(secret, qr.sessionId, qr.window));
  if (!timingSafeEqual(expected, Buffer.from(qr.signature))) return 'invalid';
  const age = Math.floor(now / QR_WINDOW_MS) - qr.window;
  // The previous code stays valid so a scan made just as the code changes still counts.
  return age === 0 || age === 1 ? 'ok' : 'expired';
}
