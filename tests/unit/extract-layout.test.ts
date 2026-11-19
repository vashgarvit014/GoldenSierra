import { describe, expect, it } from 'vitest';
import { parseHtml } from '@/lib/ingest/extract';

/** Directory and job-board pages built from plain divs (ChamberMaster, Squarespace) keep their text. */
describe('page text extraction', () => {
  const page = (main: string) => `<html><body><nav><a href="/x">Menu</a></nav><main>${main}</main></body></html>`;

  it('keeps names and descriptions that live in plain divs and links', () => {
    const t = parseHtml(page(`<h1>Job Search</h1>
      <div class="mn-listing"><div class="mn-title"><a href="/m/1">El Dorado Irrigation District</a></div>
        <div class="mn-job-title">Director of Finance</div><div class="mn-category">Category: Financial Services</div>
        <div class="mn-desc">Lead long-range financial planning.</div></div>
      <ul><li>(530) 622-4513</li></ul>`), 'https://example.org/jobs').text;
    for (const s of ['El Dorado Irrigation District', 'Director of Finance', 'Category: Financial Services', 'Lead long-range financial planning.', '- (530) 622-4513', '# Job Search']) expect(t).toContain(s);
    expect(t).not.toContain('Menu');
  });

  it('never glues adjacent blocks together and never repeats nested text', () => {
    const t = parseHtml(page(`<ul><li><p>Hope Valley Campground</p><p>Desolation Hotel</p></li></ul><p>Alpha<br>Beta</p>`), 'https://example.org/').text;
    expect(t).not.toMatch(/CampgroundDesolation|AlphaBeta/);
    expect(t.match(/Desolation Hotel/g)).toHaveLength(1);
  });
});

describe('short pages are not mistaken for JavaScript apps', () => {
  it('a CMS page with a dozen real words and many scripts is indexable; an empty app shell is not', async () => {
    const { looksJsRendered } = await import('@/lib/ingest/extract');
    const scripts = '<script></script>'.repeat(8);
    expect(looksJsRendered(`<html>${scripts}<main><h1>Careers</h1><p>There are no active recruitments at this time.</p></main></html>`, '# Careers at Golden Sierra Recruitments There are no active recruitments at this time. Golden Sierra Employees Approved Salary Schedule')).toBe(false);
    expect(looksJsRendered(`<html>${scripts}<div id="root"></div></html>`, '')).toBe(true);
  });
});

describe('PDF scope includes the site\'s own subdomains', () => {
  it('old.goldensierra.com belongs to goldensierra.com; another site does not', async () => {
    const { urlInSiteFamily } = await import('@/lib/ingest/crawler');
    expect(urlInSiteFamily('https://old.goldensierra.com/app/uploads/form.pdf', 'goldensierra.com')).toBe(true);
    expect(urlInSiteFamily('https://goldensierra.com.evil.example/x.pdf', 'goldensierra.com')).toBe(false);
    expect(urlInSiteFamily('https://notgoldensierra.com/x.pdf', 'goldensierra.com')).toBe(false);
  });
});

describe('short pages', () => {
  it('a short page that states something is indexed; link lists and CMS placeholders are not', async () => {
    const { isLowValue } = await import('@/lib/ingest/clean');
    expect(isLowValue('# Careers at Golden Sierra\n\n### Recruitments\n\nThere are no active recruitments at this time.\n\n### Golden Sierra Employees\n- Approved Salary Schedule')).toBe(false);
    expect(isLowValue('# Links\n- Placer County\n- El Dorado County\n- Alpine County\n- CalJOBS\n- EDD\n- Covered California\n- Sierra College')).toBe(true);
    expect(isLowValue('# Hello world!\n\nWelcome to WordPress. This is your first post. Edit or delete it, then start writing!')).toBe(true);
  });
});
