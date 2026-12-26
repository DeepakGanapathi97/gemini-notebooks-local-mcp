// Executed by chrome.scripting in the isolated world; no external dependencies.
export function readDashboard(limit) {
  const rows = new Map();
  const visible = el => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const clean = text => String(text || '').replace(/\s+/g, ' ').trim().slice(0, 240);
  const textOf = el => clean(el?.innerText || el?.textContent);
  const parseId = raw => {
    try {
      const url = new URL(raw, location.href);
      if (url.origin !== location.origin) return null;
      return url.pathname.match(/\/notebook\/([A-Za-z0-9_-]{10,128})(?:\/|$)/)?.[1] || null;
    } catch { return null; }
  };
  const titleForLink = el => {
    const direct = clean(el.getAttribute('aria-label'));
    if (direct) return { title: direct, quality: 5 };
    const labelled = clean(String(el.getAttribute('aria-labelledby') || '').split(/\s+/).map(id => textOf(document.getElementById(id))).filter(Boolean).join(' '));
    if (labelled) return { title: labelled, quality: 5 };
    const heading = textOf(el.querySelector('h1,h2,h3,h4,[role="heading"],[data-notebook-title]'));
    if (heading) return { title: heading, quality: 4 };
    const explicit = clean(el.getAttribute('title'));
    if (explicit) return { title: explicit, quality: 3 };
    // The card has a title followed by metadata such as a date and source count.
    const lines = String(el.innerText || el.textContent || '').split(/\r?\n/).map(clean).filter(x => x && !/^\d+\s+sources?$/i.test(x) && !/^\d{1,2}\s+\p{L}{3,9}\s+\d{4}$/u.test(x) && !/^project actions$/i.test(x));
    return { title: lines[0] || null, quality: lines.length ? 1 : 0 };
  };
  // Only standard same-origin notebook links; third-party data-* attributes are
  // not relied on. A duplicate decorative link cannot hide a good title.
  for (const el of document.querySelectorAll('a[href*="/notebook/"]')) {
    if (!visible(el)) continue;
    const id = parseId(el.getAttribute('href'));
    if (!id) continue;
    const candidate = titleForLink(el);
    if (!rows.has(id) || rows.get(id).quality < candidate.quality) rows.set(id, { id, ...candidate });
  }
  const items = Array.from(rows.values()).slice(0, limit).map(({ id, title }) => ({ id, title }));
  return {
    items,
    coverage: items.length ? 'visible-dom-only' : 'unknown',
    detectedLinks: rows.size,
    warning: items.length ? 'Only notebook cards currently exposed by the rendered dashboard are reported. This is not an exhaustive account listing.' : 'No readable notebook card links were found. The dashboard may still be loading, may be empty, or may use an unsupported layout.'
  };
}
