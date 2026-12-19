import { describe, expect, it } from 'vitest';
import { decryptSecret, encryptSecret } from '../src/utils/crypto.js';

describe('secret encryption', () => {
  it('encrypts and decrypts GitHub tokens with AES-256-GCM', () => {
    const token = 'ghp_exampleSecretToken1234567890';
    const encrypted = encryptSecret(token);

    expect(encrypted).not.toBe(token);
    expect(encrypted.split(':')).toHaveLength(3);
    expect(decryptSecret(encrypted)).toBe(token);
  });

  it('handles empty values safely', () => {
    expect(encryptSecret('')).toBe('');
    expect(decryptSecret('')).toBe('');
  });
});
