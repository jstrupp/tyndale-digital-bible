import { describe, expect, it } from 'vitest';
import { formatHash, parseHash } from './route';

describe('reader route hash', () => {
  it('round-trips a full route', () => {
    const r = { translationId: 'web-sample', bookId: 'JHN', chapter: 1, verse: 14, compareId: 'kjv-sample' };
    expect(formatHash(r)).toBe('#/web-sample/JHN/1:14?vs=kjv-sample');
    expect(parseHash(formatHash(r))).toEqual(r);
  });

  it('parses a minimal route', () => {
    expect(parseHash('#/kjv-sample/1CO/13')).toEqual({ translationId: 'kjv-sample', bookId: '1CO', chapter: 13 });
  });

  it('rejects malformed hashes', () => {
    for (const h of ['', '#', '#/web/john/1', '#/web/JHN/0', '#/web/JHN/x', '#/WEB/JHN/1']) {
      expect(parseHash(h)).toBeUndefined();
    }
  });
});
