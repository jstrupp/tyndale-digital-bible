// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import web from '../../../packages/bible-data/translations/web-sample.json';
import kjv from '../../../packages/bible-data/translations/kjv-sample.json';
import { App } from './App';

const files: Record<string, unknown> = {
  'index.json': {
    translations: [
      { ...web.translation, file: 'web-sample.json' },
      { ...kjv.translation, file: 'kjv-sample.json' },
    ],
  },
  'web-sample.json': web,
  'kjv-sample.json': kjv,
};

beforeEach(() => {
  window.location.hash = '';
  localStorage.clear();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const name = String(url).split('/').pop() ?? '';
      const body = files[name];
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
  it('opens the first available chapter and labels sample data', async () => {
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Genesis 1' })).toBeTruthy();
    expect(screen.getByText(/Sample data/)).toBeTruthy();
    expect(screen.getByText(/In the beginning, God created the heavens and the earth\./)).toBeTruthy();
  });

  it('navigates by book and compares two versions side by side', async () => {
    window.location.hash = '#/web-sample/PSA/23';
    render(<App />);
    await screen.findByRole('heading', { name: 'Psalms 23' });
    expect(screen.getByText(/Yahweh is my shepherd/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Compare' }));
    const kjvChapter = await screen.findByRole('article', { name: /King James Version/ });
    expect(within(kjvChapter).getByText(/The LORD is my shepherd; I shall not want\./)).toBeTruthy();
    expect(window.location.hash).toBe('#/web-sample/PSA/23?vs=kjv-sample');

    fireEvent.change(screen.getByRole('combobox', { name: 'Book' }), { target: { value: 'JHN' } });
    expect(await screen.findAllByRole('heading', { name: 'John 1' })).toHaveLength(2);
  });

  it('searches the current version and jumps to a result', async () => {
    window.location.hash = '#/kjv-sample/GEN/1';
    render(<App />);
    await screen.findByRole('heading', { name: 'Genesis 1' });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search text' }), { target: { value: 'word flesh' } });
    expect(await screen.findByText('1 verse found')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /John 1:14/ }));
    await screen.findByRole('heading', { name: 'John 1' });
    expect(window.location.hash).toBe('#/kjv-sample/JHN/1:14');
  });
});
