/**
 * Worker data on a shared phone is stored encrypted (AES-GCM). The key comes from the
 * person's password or PIN and cannot be exported. Signing out deletes the key, so what is left
 * on the device cannot be read until the same person signs in again, online or offline.
 */
const enc = new TextEncoder();
const dec = new TextDecoder();

export const newSalt = () => crypto.getRandomValues(new Uint8Array(16));

export async function deriveKey(password, salt) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 310_000 },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function seal(key, value) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return { iv, data: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(value))) };
}
export async function unseal(key, { iv, data }) {
  return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data)));
}

const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // no 0/O or 1/I: these get read aloud
export function newCaseCode() {
  const c = [...crypto.getRandomValues(new Uint8Array(7))].map((b) => alphabet[b % 32]).join('');
  return `CS-${c.slice(0, 4)}-${c.slice(4)}`;
}
