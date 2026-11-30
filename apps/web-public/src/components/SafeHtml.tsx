import React from 'react';
import DOMPurify from 'dompurify';

interface SafeHtmlProps {
  content: string;
  className?: string;
  as?: keyof JSX.IntrinsicElements;
}

const ALLOWED_TAGS = [
  'div', 'span', 'p', 'br', 'hr',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'ul', 'ol', 'li',
  'strong', 'em', 'b', 'i', 'u', 's', 'del', 'ins', 'sub', 'sup', 'mark',
  'a', 'img', 'video', 'source', 'iframe',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption', 'colgroup', 'col',
  'article', 'section', 'aside', 'header', 'footer', 'nav', 'main', 'figure', 'figcaption',
  'blockquote', 'pre', 'code', 'details', 'summary',
];

const ALLOWED_ATTR = [
  'href', 'src', 'alt', 'title', 'class', 'id', 'style',
  'width', 'height', 'target', 'rel',
  'colspan', 'rowspan', 'scope',
  'controls', 'autoplay', 'muted', 'loop', 'poster',
  'frameborder', 'allowfullscreen', 'allow',
  'loading', 'decoding',
];

DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A' && node.getAttribute('target') === '_blank') {
    node.setAttribute('rel', 'noopener noreferrer');
  }
  if (node.tagName === 'IFRAME') {
    const src = node.getAttribute('src') || '';
    const allowedDomains = [
      'youtube.com', 'www.youtube.com', 'youtube-nocookie.com',
      'vimeo.com', 'player.vimeo.com',
      'maps.google.com', 'www.google.com/maps',
    ];
    const isSafe = allowedDomains.some(domain => src.includes(domain));
    if (!isSafe) {
      node.remove();
    }
  }
});

export function sanitizeHtml(html: string): string {
  if (!html) return '';
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ADD_TAGS: ['iframe'],
    ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder'],
    FORCE_BODY: true,
  });
}

const SafeHtml: React.FC<SafeHtmlProps> = ({ content, className, as: Tag = 'div' }) => {
  const cleanHtml = sanitizeHtml(content);
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: cleanHtml }} />;
};

export default SafeHtml;
