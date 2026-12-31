import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { CANONICAL_ORIGIN, buildCanonicalUrl, isNoindexPath } from '../../shared/index.js';

function setMetaTag(attrName, attrValue, content) {
  if (typeof document === 'undefined' || !content) return;
  let tag = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attrName, attrValue);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function removeMetaTag(attrName, attrValue) {
  if (typeof document === 'undefined') return;
  const tag = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (tag) tag.remove();
}

function setCanonicalLink(href) {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!href) {
    if (link) link.remove();
    return;
  }
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function setJsonLdScript(data) {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById('nandini-ld-json');
  if (!data) {
    if (existing) existing.remove();
    return;
  }
  const el = existing || document.createElement('script');
  el.id = 'nandini-ld-json';
  el.type = 'application/ld+json';
  el.textContent = JSON.stringify(data);
  if (!existing) {
    document.head.appendChild(el);
  }
}

export function useDocumentTitle(title, description, options = {}) {
  const { pathname } = useLocation();
  const {
    fullTitle = '',
    canonicalPath,
    noindex,
    ogType = 'website',
    imageUrl = '',
    jsonLd = null,
  } = options;

  const jsonLdSerialized = jsonLd ? JSON.stringify(jsonLd) : '';

  useEffect(() => {
    const resolvedTitle =
      fullTitle ||
      (title
        ? `${title} | Nandini Opticals Sircilla`
        : 'Nandini Opticals | Optical Shop in Sircilla Since 2001');

    document.title = resolvedTitle;

    if (description) {
      setMetaTag('name', 'description', description);
      setMetaTag('property', 'og:description', description);
      setMetaTag('name', 'twitter:description', description);
    }

    const shouldNoindex = typeof noindex === 'boolean' ? noindex : isNoindexPath(pathname);
    setMetaTag('name', 'robots', shouldNoindex ? 'noindex, nofollow' : 'index, follow');

    const canonicalHref = shouldNoindex
      ? ''
      : buildCanonicalUrl(CANONICAL_ORIGIN, canonicalPath || pathname);

    setCanonicalLink(canonicalHref);

    setMetaTag('property', 'og:title', resolvedTitle);
    setMetaTag('property', 'og:type', ogType);
    setMetaTag('property', 'og:site_name', 'Nandini Opticals');
    setMetaTag('name', 'twitter:title', resolvedTitle);
    setMetaTag('name', 'twitter:card', 'summary_large_image');

    if (canonicalHref) {
      setMetaTag('property', 'og:url', canonicalHref);
    } else {
      removeMetaTag('property', 'og:url');
    }

    if (imageUrl && /^https?:\/\//i.test(imageUrl)) {
      setMetaTag('property', 'og:image', imageUrl);
      setMetaTag('name', 'twitter:image', imageUrl);
    } else {
      removeMetaTag('property', 'og:image');
      removeMetaTag('name', 'twitter:image');
    }

    if (jsonLdSerialized) {
      setJsonLdScript(JSON.parse(jsonLdSerialized));
    } else if (shouldNoindex) {
      setJsonLdScript(null);
    }
  }, [
    title,
    description,
    fullTitle,
    canonicalPath,
    pathname,
    noindex,
    ogType,
    imageUrl,
    jsonLdSerialized,
  ]);
}
