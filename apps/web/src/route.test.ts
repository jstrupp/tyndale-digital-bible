import { describe, expect, it } from 'vitest';
import { formatHash, parseHash } from './route';

describe('reader route hash', () => {
  it('round-trips a full route', () => {
    const r = { translationId: 'web', bookId: 'JHN', chapter: 1, verse: 14, compareId: 'kjv' };
    expect(formatHash(r)).toBe('#/web/JHN/1:14?vs=kjv');
    expect(parseHash(formatHash(r))).toEqual(r);
  });

  it('parses a minimal route', () => {
    expect(parseHash('#/kjv/1CO/13')).toEqual({ translationId: 'kjv', bookId: '1CO', chapter: 13 });
  });

  it('rejects malformed hashes', () => {
    for (const h of ['', '#', '#/web/john/1', '#/web/JHN/0', '#/web/JHN/x', '#/WEB/JHN/1']) {
      expect(parseHash(h)).toBeUndefined();
    }
  });
});
