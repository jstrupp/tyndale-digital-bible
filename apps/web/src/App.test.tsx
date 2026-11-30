// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { App } from './App';

const ROOT = resolve(dirname(import.meta.filename), '../../../packages/bible-data/translations') + '/';
const readJson = (path: string): unknown => JSON.parse(readFileSync(ROOT + path, 'utf8'));

/** Serves the real generated content the way content-plugin.ts does. */
function serve(path: string): unknown {
  if (path === 'index.json') {
    return {
      translations: ['kjv', 'web'].map((id) => (readJson(`${id}/manifest.json`) as { translation: unknown }).translation),
    };
  }
  if (/^(web|kjv)\/(manifest|[1-3A-Z][A-Z0-9]{2})\.json$/.test(path)) return readJson(path);
  return undefined;
}

const requested: string[] = [];

beforeEach(() => {
  window.location.hash = '';
  localStorage.clear();
  requested.length = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const path = String(url).split('/content/translations/').pop() ?? '';
      requested.push(path);
      const body = serve(path);
      return body
        ? new Response(JSON.stringify(body), { status: 200 })
        : new Response('not found', { status: 404 });
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('App', () => {
  // Runs first: content.ts caches responses per module instance.
  it('opens Genesis 1 by default, loading only the book it needs, with no sample banner', async () => {
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Genesis 1' })).toBeTruthy();
    expect(await screen.findByText(/In the beginning God created the heaven and the earth\./)).toBeTruthy();
    expect(screen.queryByText(/Sample data/)).toBeNull();
    expect(requested).toEqual(['index.json', 'kjv/manifest.json', 'kjv/GEN.json']);
  });

  it('renders Romans 8 and compares two full translations side by side', async () => {
    window.location.hash = '#/web/ROM/8';
    render(<App />);
    await screen.findByRole('heading', { name: 'Romans 8' });
    expect(await screen.findByText(/We know that all things work together for good for those who love God/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Compare' }));
    const kjvChapter = await screen.findByRole('article', { name: /King James Version/ });
    expect(await within(kjvChapter).findByText(/all things work together for good to them that love God/)).toBeTruthy();
    expect(window.location.hash).toBe('#/web/ROM/8?vs=kjv');

    fireEvent.change(screen.getByRole('combobox', { name: 'Book' }), { target: { value: 'REV' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Chapter' }), { target: { value: '22' } });
    expect(await screen.findAllByRole('heading', { name: 'Revelation 22' })).toHaveLength(2);
    expect(await screen.findByText(/The grace of our Lord Jesus Christ be with you all\. Amen\./)).toBeTruthy();
  });

  it('moves across book boundaries with the pager', async () => {
    window.location.hash = '#/kjv/MAL/4';
    render(<App />);
    await screen.findByRole('heading', { name: 'Malachi 4' });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    expect(await screen.findByRole('heading', { name: 'Matthew 1' })).toBeTruthy();
    expect(window.location.hash).toBe('#/kjv/MAT/1');
  });

  it('snaps an unknown chapter to the first chapter of the book', async () => {
    window.location.hash = '#/web/JUD/9';
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Jude 1' })).toBeTruthy();
  });

  it('searches the current book and jumps to a result', async () => {
    window.location.hash = '#/kjv/JHN/3';
    render(<App />);
    await screen.findByRole('heading', { name: 'John 3' });
    await screen.findByText(/For God so loved the world/);
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search text' }), { target: { value: 'word flesh dwelt' } });
    expect(await screen.findByText('1 verse found')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /John 1:14/ }));
    await screen.findByRole('heading', { name: 'John 1' });
    expect(window.location.hash).toBe('#/kjv/JHN/1:14');
  });

  it('searches the whole Bible when asked', async () => {
    window.location.hash = '#/kjv/GEN/1';
    render(<App />);
    await screen.findByText(/In the beginning God created/);
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Whole Bible' }));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search text' }), { target: { value: 'jesus wept' } });
    const button = await screen.findByRole('button', { name: /John 11:35/ }, { timeout: 10000 });
    expect(button).toBeTruthy();
    // Book files are cached in memory across tests, so only check that more than the open book was fetched.
    expect(requested.some((p) => p === 'kjv/OBA.json')).toBe(true);
  }, 20000);
});
