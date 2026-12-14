export const markdownAlt = (value) => value.replace(/[\r\n]+/g, ' ').replace(/([\\\[\]])/g, '\\$1');
const htmlAttr = (value) =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function webLink(value) {
  if (!value) return '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch {
    return '';
  }
}

export function badgeSnippets(url, label, link) {
  const href = webLink(link);
  const imageMarkdown = `![${markdownAlt(label)}](${url})`;
  const imageHtml = `<img src="${htmlAttr(url)}" alt="${htmlAttr(label)}" />`;
  return {
    markdown: href ? `[${imageMarkdown}](<${href}>)` : imageMarkdown,
    html: href ? `<a href="${htmlAttr(href)}">${imageHtml}</a>` : imageHtml,
  };
}
