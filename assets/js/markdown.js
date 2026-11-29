import {root} from './model.js';

let parser;
export function markdownFragment(markdown, file) {
  const {DOMPurify, marked} = window;
  if (!marked?.Marked || !DOMPurify?.isSupported) throw new Error('Không thể khởi tạo trình đọc Markdown.');
  parser ??= new marked.Marked({
    gfm: true,
    renderer: {html() { return ''; }}
  });
  const rendered = parser.parse(markdown.replace(/^\uFEFF/, ''));
  const fragment = DOMPurify.sanitize(rendered, {
    RETURN_DOM_FRAGMENT: true,
    USE_PROFILES: {html: true},
    ALLOW_DATA_ATTR: false,
    FORBID_TAGS: ['style', 'form', 'iframe', 'video', 'audio'],
    FORBID_ATTR: ['style', 'srcset']
  });
  fragment.querySelectorAll('a').forEach(link => {
    const url = resolveUrl(link.getAttribute('href'), file);
    if (!url || !['http:', 'https:', 'mailto:'].includes(url.protocol)) link.removeAttribute('href');
    else link.href = url.href;
  });
  fragment.querySelectorAll('img').forEach(image => {
    const alternative = image.getAttribute('alt') ?? '';
    const url = resolveUrl(image.getAttribute('src'), file);
    const imageRoot = new URL('assets/illustrations/', root);
    if (!url || url.origin !== imageRoot.origin || !url.pathname.startsWith(imageRoot.pathname) ||
        !/\.(png|webp|jpe?g)$/i.test(url.pathname)) {
      image.replaceWith(document.createTextNode(alternative || 'Ảnh minh họa không khả dụng.'));
      return;
    }
    image.src = url.href;
    image.loading = 'lazy';
    image.decoding = 'async';
    const caption = image.title;
    const original = image.parentElement;
    const block = original?.tagName === 'P' && original.children.length === 1 && !original.textContent.trim();
    if (original?.tagName === 'A') return;
    const link = document.createElement('a');
    link.className = 'illustration-link';
    link.href = url.href;
    link.target = '_blank';
    link.rel = 'noopener';
    link.dataset.illustration = '';
    link.setAttribute('aria-label', 'Xem ảnh lớn' + (alternative ? ' · ' + alternative : ''));
    if (!block) {
      image.replaceWith(link);
      link.append(image);
      return;
    }
    const figure = document.createElement('figure');
    original.replaceWith(figure);
    link.append(image);
    figure.append(link);
    if (caption) {
      const text = document.createElement('figcaption');
      text.textContent = caption;
      figure.append(text);
    }
  });
  return fragment;
}

function resolveUrl(value, base) {
  if (!value || !value.trim()) return null;
  try {
    return new URL(value, base);
  } catch {
    return null;
  }
}

const wordSegmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('vi', {granularity: 'word'}) : null;
export function countWords(fragment) {
  const walker = document.createTreeWalker(fragment, NodeFilter.SHOW_TEXT);
  const text = [];
  while (walker.nextNode()) text.push(walker.currentNode.nodeValue);
  const content = text.join(' ');
  if (!wordSegmenter) return (content.match(/[\p{L}\p{N}]+/gu) ?? []).length;
  let count = 0;
  for (const segment of wordSegmenter.segment(content)) if (segment.isWordLike) count++;
  return count;
}
