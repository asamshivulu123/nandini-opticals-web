import { Readable } from 'node:stream';
import { parseInstagramReelUrl } from '../../shared/index.js';
import { AppError } from '../utils/AppError.js';

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

const CACHE_TTL_MS = 10 * 60 * 1000;
const mediaCache = new Map();

function decodeEscapedUrl(raw) {
  if (!raw) return '';
  return raw
    .replace(/\\u0026/gi, '&')
    .replace(/\\\//g, '/')
    .replace(/&amp;/g, '&')
    .trim();
}

function decodeHtmlEntities(raw) {
  if (!raw) return '';
  return raw
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

function isPublicInstagramPageHost(urlStr) {
  try {
    const u = new URL(urlStr);
    const h = u.hostname.toLowerCase();
    return (
      u.protocol === 'https:' &&
      (h === 'instagram.com' ||
        h === 'www.instagram.com' ||
        h === 'm.instagram.com' ||
        h === 'l.instagram.com' ||
        h === 'instagr.am' ||
        h === 'www.instagr.am')
    );
  } catch {
    return false;
  }
}

function isAllowedInstagramCdnHost(urlStr) {
  try {
    const u = new URL(urlStr);
    const h = u.hostname.toLowerCase();
    return (
      u.protocol === 'https:' &&
      (h.endsWith('.cdninstagram.com') ||
        h.endsWith('.fbcdn.net') ||
        h.endsWith('.instagram.com') ||
        h === 'instagram.com')
    );
  } catch {
    return false;
  }
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 6000) {
  let currentUrl = url;
  const maxRedirects = 5;

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    if (!isPublicInstagramPageHost(currentUrl) && !isAllowedInstagramCdnHost(currentUrl)) {
      throw new AppError('Disallowed external URL target', 400, 'INVALID_EXTERNAL_URL');
    }

    const resp = await fetch(currentUrl, {
      ...options,
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        ...(options.headers || {}),
      },
    });

    if (resp.status >= 300 && resp.status < 400) {
      const location = resp.headers.get('location');
      if (!location) return resp;
      const nextUrl = new URL(location, currentUrl).toString();
      if (!isPublicInstagramPageHost(nextUrl) && !isAllowedInstagramCdnHost(nextUrl)) {
        throw new AppError('Redirect target not allowed', 400, 'INVALID_REDIRECT_TARGET');
      }
      currentUrl = nextUrl;
      continue;
    }

    return resp;
  }

  throw new AppError('Too many redirects from Instagram', 502, 'TOO_MANY_REDIRECTS');
}

function extractMetadataFromHtml(html) {
  if (!html) return { thumbnailUrl: '', videoUrl: '', title: '', canonicalUrl: '' };

  const canonicalMatch =
    html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+property=["']og:url["'][^>]+content=["']([^"']+)["']/i);
  const canonicalUrl = canonicalMatch ? decodeEscapedUrl(canonicalMatch[1]) : '';

  const videoMatches = [
    html.match(/"video_url"\s*:\s*"([^"]+)"/i),
    html.match(/<meta[^>]+property=["']og:video(?::secure_url)?["'][^>]+content=["']([^"']+)["']/i),
    html.match(/<video[^>]+src=["']([^"']+)["']/i),
  ];
  let videoUrl = '';
  for (const m of videoMatches) {
    if (m?.[1]) {
      const candidate = decodeEscapedUrl(m[1]);
      if (isAllowedInstagramCdnHost(candidate)) {
        videoUrl = candidate;
        break;
      }
    }
  }

  const thumbMatches = [
    html.match(/<img[^>]+class=["'][^"']*EmbeddedMediaImage[^"']*["'][^>]+src=["']([^"']+)["']/i),
    html.match(/"display_url"\s*:\s*"([^"]+)"/i),
    html.match(/"thumbnail_src"\s*:\s*"([^"]+)"/i),
    html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i),
  ];
  let thumbnailUrl = '';
  for (const m of thumbMatches) {
    if (m?.[1]) {
      const candidate = decodeEscapedUrl(m[1]);
      if (isAllowedInstagramCdnHost(candidate)) {
        thumbnailUrl = candidate;
        break;
      }
    }
  }

  const captionMatch =
    html.match(/<div[^>]+class=["'][^"']*Caption[^"']*["'][^>]*>([\s\S]*?)<\/div>/i) ||
    html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i);
  let title = '';
  if (captionMatch?.[1]) {
    title = decodeHtmlEntities(captionMatch[1].replace(/<[^>]+>/g, ' '))
      .replace(/\s+/g, ' ')
      .replace(/^[^:]+on Instagram:\s*/i, '')
      .replace(/^"|"$/g, '')
      .trim()
      .slice(0, 120);
  }

  return { thumbnailUrl, videoUrl, title, canonicalUrl };
}

export async function resolveInstagramReel(rawInput, { forceRefresh = false } = {}) {
  let parsed = parseInstagramReelUrl(rawInput);
  if (!parsed.isValid) {
    throw new AppError(
      'Please enter a valid Instagram Reel, Post, or Share URL.',
      400,
      'INVALID_INSTAGRAM_URL'
    );
  }

  const cacheKey = parsed.cleanUrl || parsed.inputUrl;
  const cached = !forceRefresh ? mediaCache.get(cacheKey) : null;
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached;
  }

  let resolved = { ...parsed };
  let meta = { thumbnailUrl: '', videoUrl: '', title: '', canonicalUrl: '' };

  try {
    // Follow redirects for /share/... or instagr.am or mirror links
    if (resolved.needsResolve || resolved.inputUrl.includes('instagr.am')) {
      const resp = await fetchWithTimeout(resolved.inputUrl, { redirect: 'follow' });
      const html = await resp.text().catch(() => '');
      const htmlMeta = extractMetadataFromHtml(html);

      const candidateUrls = [resp.url, htmlMeta.canonicalUrl].filter(Boolean);
      for (const candidate of candidateUrls) {
        const reParsed = parseInstagramReelUrl(candidate);
        if (reParsed.isValid && !reParsed.isShareLink && reParsed.embedUrl) {
          resolved = reParsed;
          break;
        }
      }
      meta = { ...meta, ...htmlMeta };
    }

    // Fetch official captioned embed page to extract thumbnail & direct video_url if available
    if (resolved.embedUrl && (!meta.videoUrl || !meta.thumbnailUrl)) {
      const captionedUrl = `${resolved.cleanUrl}embed/captioned/`;
      const embedResp = await fetchWithTimeout(captionedUrl);
      if (embedResp.ok) {
        const embedHtml = await embedResp.text();
        const embedMeta = extractMetadataFromHtml(embedHtml);
        meta = {
          thumbnailUrl: meta.thumbnailUrl || embedMeta.thumbnailUrl,
          videoUrl: meta.videoUrl || embedMeta.videoUrl,
          title: meta.title || embedMeta.title,
          canonicalUrl: meta.canonicalUrl || embedMeta.canonicalUrl,
        };
      }
    }

    // Last fallback: fetch main reel page HTML for og:video / og:image
    if (resolved.cleanUrl && !resolved.isShareLink && (!meta.videoUrl || !meta.thumbnailUrl)) {
      const pageResp = await fetchWithTimeout(resolved.cleanUrl);
      if (pageResp.ok) {
        const pageHtml = await pageResp.text();
        const pageMeta = extractMetadataFromHtml(pageHtml);
        meta = {
          thumbnailUrl: meta.thumbnailUrl || pageMeta.thumbnailUrl,
          videoUrl: meta.videoUrl || pageMeta.videoUrl,
          title: meta.title || pageMeta.title,
          canonicalUrl: meta.canonicalUrl || pageMeta.canonicalUrl,
        };
      }
    }
  } catch {
    // Graceful fallback: return parsed URL details even if external fetch fails/times out
  }

  const result = {
    isValid: true,
    isShareLink: Boolean(resolved.isShareLink),
    needsResolve: Boolean(resolved.needsResolve),
    shortcode: resolved.shortcode,
    kind: resolved.kind,
    cleanUrl: resolved.cleanUrl,
    embedUrl: resolved.embedUrl,
    thumbnailUrl: meta.thumbnailUrl || '',
    videoUrl: meta.videoUrl || '',
    title: meta.title || '',
    hasDirectVideo: Boolean(meta.videoUrl),
    fetchedAt: Date.now(),
  };

  if (mediaCache.size > 100) {
    const firstKey = mediaCache.keys().next().value;
    if (firstKey) mediaCache.delete(firstKey);
  }
  mediaCache.set(cacheKey, result);
  if (result.cleanUrl) mediaCache.set(result.cleanUrl, result);

  return result;
}

export async function proxyInstagramCdnMedia(targetUrl, req, res, expectedType = 'video') {
  if (!targetUrl || !isAllowedInstagramCdnHost(targetUrl)) {
    throw new AppError('Media unavailable', 404, 'MEDIA_NOT_FOUND');
  }

  const headers = { 'User-Agent': USER_AGENT };
  if (req.headers.range && expectedType === 'video') {
    headers.Range = req.headers.range;
  }

  let upstream = await fetch(targetUrl, {
    headers,
    redirect: 'manual',
    signal: AbortSignal.timeout(15000),
  });

  if (upstream.status >= 300 && upstream.status < 400) {
    const loc = upstream.headers.get('location');
    if (loc) {
      const nextUrl = new URL(loc, targetUrl).toString();
      if (!isAllowedInstagramCdnHost(nextUrl)) {
        throw new AppError('Disallowed media redirect', 400, 'INVALID_MEDIA_REDIRECT');
      }
      upstream = await fetch(nextUrl, {
        headers,
        redirect: 'manual',
        signal: AbortSignal.timeout(15000),
      });
    }
  }

  if (!upstream.ok && upstream.status !== 206) {
    throw new AppError('Unable to fetch Instagram media', 404, 'MEDIA_NOT_FOUND');
  }

  res.status(upstream.status);
  const contentType =
    upstream.headers.get('content-type') ||
    (expectedType === 'video' ? 'video/mp4' : 'image/jpeg');
  res.setHeader('Content-Type', contentType);
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader('Cache-Control', 'public, max-age=300');

  const contentLength = upstream.headers.get('content-length');
  if (contentLength) res.setHeader('Content-Length', contentLength);

  const contentRange = upstream.headers.get('content-range');
  if (contentRange) res.setHeader('Content-Range', contentRange);

  const acceptRanges = upstream.headers.get('accept-ranges');
  if (acceptRanges) res.setHeader('Accept-Ranges', acceptRanges);

  if (!upstream.body) {
    return res.end();
  }

  Readable.fromWeb(upstream.body).pipe(res);
}
