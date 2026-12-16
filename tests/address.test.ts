import { it, expect } from 'vitest';
import { toAddress } from '../src/address';
it('keeps addresses, completes domains and searches the rest', () => {
  expect(toAddress('https://a.com/x')).toBe('https://a.com/x');
  expect(toAddress('pinterest.com/u/b')).toBe('https://pinterest.com/u/b');
  expect(toAddress('armadura fantasia')).toContain('tbm=isch&q=armadura%20fantasia');
});
