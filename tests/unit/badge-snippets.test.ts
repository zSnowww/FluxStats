import { describe, expect, it } from 'bun:test';

const script = new URL('../../public/assets/badge-snippets.js', import.meta.url).href;
const { badgeSnippets } = await import(script);

describe('Badge Studio snippets', () => {
  const imageUrl = 'https://fluxstats.example/api/badges/static?label=build&style=classic';

  it('encodes labels and image URLs for their output format', () => {
    const snippets = badgeSnippets(imageUrl, 'build "[test]" <&>', '');
    expect(snippets.markdown).toBe(`![build "\\[test\\]" <&>](${imageUrl})`);
    expect(snippets.html).toBe(
      '<img src="https://fluxstats.example/api/badges/static?label=build&amp;style=classic" alt="build &quot;[test]&quot; &lt;&amp;&gt;" />',
    );
  });

  it('only wraps snippets with valid HTTP and HTTPS links', () => {
    for (const link of ['file:///tmp/badge', 'not a URL', '//example.com/docs']) {
      expect(badgeSnippets(imageUrl, 'build', link)).toEqual(badgeSnippets(imageUrl, 'build', ''));
    }
    const link = 'https://example.com/docs(a)?x=1&y=2';
    const snippets = badgeSnippets(imageUrl, 'build', link);
    expect(snippets.markdown).toBe(`[![build](${imageUrl})](<${link}>)`);
    expect(snippets.html).toStartWith('<a href="https://example.com/docs(a)?x=1&amp;y=2">');
    expect(badgeSnippets(imageUrl, 'build', 'http://example.com/').html).toStartWith(
      '<a href="http://example.com/">',
    );
  });
});
